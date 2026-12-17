import {
  addDays,
  addMinutes,
  minutesToTime,
  buildOccurrences,
  buildSlots,
  bookedMap,
  bookingFamilyIds,
  dateLabel,
  diffDays,
  isUuid,
  isValidDate,
  lastDeliveryByAssistito,
  loadCalendarData,
  makeService,
  normalizeTime,
  notifyEmail,
  nowRomeMinutes,
  readAll,
  readSettings,
  requireLevel,
  sendError,
  todayRome,
  volunteerFullName,
} from '../shared.js';
import {
  bookingFamilyNames,
  bookingVariables,
  buildBookingIcsAttachment,
  renderNotification,
} from '../notifications.js';

function cycleDatesFor(date, openDates) {
  if (!openDates.length) return [date];
  const groups = [];
  let current = [];
  for (const item of openDates) {
    if (!current.length || diffDays(item, current[current.length - 1]) <= 1) {
      current.push(item);
    } else {
      groups.push(current);
      current = [item];
    }
  }
  if (current.length) groups.push(current);

  const exact = groups.find((group) => group.includes(date));
  if (exact) return exact;

  const distance = (group) => Math.min(...group.map((item) => Math.abs(diffDays(item, date))));
  return [...groups].sort((a, b) => distance(a) - distance(b))[0] || [date];
}

function computeBookingState(familyIds, deliveries, fallback = 'attiva') {
  if (!familyIds.length) return fallback === 'da_associare' ? 'da_associare' : 'attiva';
  const byFamily = new Map();
  for (const item of deliveries || []) {
    if (item?.assistito && item?.esito) byFamily.set(item.assistito, item.esito);
  }
  const results = familyIds.map((id) => byFamily.get(id)).filter(Boolean);
  if (results.length < familyIds.length) return 'attiva';
  return results.some((esito) => esito === 'consegnato') ? 'ritirata' : 'non_ritirata';
}

export default function registerStaffBookingRoutes(router, context, route) {
  // ------------------------------------------ GET /staff/overview
  router.get(
    '/staff/overview',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'admin')) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const [assistiti, prenotazioni, consegne, settings, calendarData] = await Promise.all([
        readAll(context, schema, 'assistiti'),
        readAll(context, schema, 'prenotazioni'),
        readAll(context, schema, 'consegne'),
        readSettings(context, schema),
        loadCalendarData(context, schema),
      ]);

      const counts = bookedMap(prenotazioni);
      const occurrences = buildOccurrences(
        calendarData.calendars.filter((calendar) => calendar.attivo !== false),
        calendarData.exceptions,
        today,
        addDays(today, 60),
      );
      const nextDate = occurrences
        .map((occurrence) => occurrence.date)
        .filter((date) => date >= today)
        .sort()[0] || null;

      let nextTurn = null;
      if (nextDate) {
        const dayOccurrences = occurrences.filter((occurrence) => occurrence.date === nextDate);
        const slots = buildSlots(dayOccurrences, counts, today, nowRomeMinutes());
        const max = slots.reduce((total, slot) => total + slot.max, 0);
        const booked = prenotazioni.filter(
          (booking) => booking.data === nextDate && booking.stato === 'attiva',
        ).length;
        nextTurn = { date: nextDate, booked, max };
      }

      const lastDelivery = lastDeliveryByAssistito(consegne);
      const daRicontattare = assistiti.filter((assistito) => {
        if (assistito.stato !== 'attivo') return false;
        const last = lastDelivery.get(assistito.id);
        return !last || diffDays(last, today) > 21;
      }).length;

      res.json({
        assistiti_attivi: assistiti.filter((assistito) => assistito.stato === 'attivo').length,
        prenotazioni_oggi: prenotazioni.filter(
          (booking) => booking.data === today && booking.stato === 'attiva',
        ).length,
        prossimo_turno: nextTurn,
        da_ricontattare: daRicontattare,
        giorni_visibilita: settings.visibilityDays,
      });
    }),
  );

  // --------------------------------------- GET /staff/distribution
  router.get(
    '/staff/distribution',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const date = String(req.query.date || todayRome()).trim();
      if (!isValidDate(date)) return sendError(res, 400, 'Data non valida (formato YYYY-MM-DD).');

      const [bookings, assistiti, volontari, consegne, assignments, calendarData] = await Promise.all([
        readAll(context, schema, 'prenotazioni', {
          filter: { data: { _eq: date } },
          sort: ['ora_inizio'],
        }),
        readAll(context, schema, 'assistiti'),
        readAll(context, schema, 'volontari'),
        readAll(context, schema, 'consegne'),
        readAll(context, schema, 'assegnazioni'),
        loadCalendarData(context, schema),
      ]);

      const activeCalendars = calendarData.calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(
        activeCalendars,
        calendarData.exceptions,
        addDays(date, -10),
        addDays(date, 10),
      );
      const openDates = [...new Set(occurrences.map((occurrence) => occurrence.date))].sort();
      const cycleDates = cycleDatesFor(date, openDates);
      const cycleSet = new Set(cycleDates);
      const deliveredIds = new Set();
      const nonRitiraIds = new Set();
      for (const item of consegne) {
        if (!item.assistito || !cycleSet.has(item.data)) continue;
        if (item.esito === 'consegnato') deliveredIds.add(item.assistito);
        else if (item.esito === 'non_venuto') nonRitiraIds.add(item.assistito);
      }
      const assistitiById = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
      const volontariById = new Map(volontari.map((volunteer) => [volunteer.id, volunteer]));
      const familyOf = (assistito) =>
        assistito
          ? { id: assistito.id, codice: assistito.codice, nome_referente: assistito.nome_referente }
          : null;
      const serializeConsegna = (item) =>
        item
          ? {
              id: item.id,
              esito: item.esito,
              motivo: item.motivo,
              ritirato_da: item.ritirato_da || null,
              delegato: Boolean(item.delegato),
            }
          : null;
      const consegneByBooking = new Map();
      for (const item of consegne) {
        if (!item.prenotazione) continue;
        if (!consegneByBooking.has(item.prenotazione)) consegneByBooking.set(item.prenotazione, []);
        consegneByBooking.get(item.prenotazione).push(item);
      }

      const deliveriesByBookingFamily = new Map();
      for (const item of consegne) {
        if (!item.prenotazione || !item.assistito) continue;
        deliveriesByBookingFamily.set(`${item.prenotazione}:${item.assistito}`, item);
      }
      const assignmentsByAssistito = new Map();
      for (const assignment of assignments) {
        if (!assignment.assistito || !assignment.volontario) continue;
        if (!assignmentsByAssistito.has(assignment.assistito)) {
          assignmentsByAssistito.set(assignment.assistito, []);
        }
        assignmentsByAssistito.get(assignment.assistito).push(assignment.volontario);
      }
      const volunteerSummary = (volunteer) =>
        volunteer
          ? {
              id: volunteer.id,
              nome: volunteerFullName(volunteer),
              email: volunteer.email || null,
            }
          : null;
      const bookingsByFamily = new Map();
      for (const booking of bookings) {
        if (booking.stato === 'annullata') continue;
        for (const familyId of bookingFamilyIds(booking)) {
          if (!bookingsByFamily.has(familyId)) bookingsByFamily.set(familyId, []);
          bookingsByFamily.get(familyId).push(booking);
        }
      }
      for (const list of bookingsByFamily.values()) {
        list.sort((a, b) => {
          const createdA = a.date_created ? new Date(a.date_created).getTime() : 0;
          const createdB = b.date_created ? new Date(b.date_created).getTime() : 0;
          if (createdA !== createdB) return createdA - createdB;
          return normalizeTime(a.ora_inizio).localeCompare(normalizeTime(b.ora_inizio));
        });
      }

      const assistitiRows = assistiti
        .filter((assistito) => assistito.stato === 'attivo')
        .map((assistito) => {
          const familyBookings = bookingsByFamily.get(assistito.id) || [];
          const primary = familyBookings[0] || null;
          const duplicates = familyBookings.slice(1);
          const assignedVolunteers = assignmentsByAssistito.get(assistito.id) || [];
          const volunteerMap = new Map();
          for (const volunteerId of assignedVolunteers) {
            const volunteer = volontariById.get(volunteerId);
            if (volunteer) volunteerMap.set(volunteer.id, volunteerSummary(volunteer));
          }
          if (primary?.volontario) {
            const volunteer = volontariById.get(primary.volontario);
            if (volunteer && !volunteerMap.has(volunteer.id)) {
              volunteerMap.set(volunteer.id, volunteerSummary(volunteer));
            }
          }
          const delivery =
            (primary && deliveriesByBookingFamily.get(`${primary.id}:${assistito.id}`)) || null;
          const cycleDelivered = deliveredIds.has(assistito.id);
          const cycleNonRitira = !cycleDelivered && nonRitiraIds.has(assistito.id);
          return {
            id: assistito.id,
            codice: assistito.codice,
            nome_referente: assistito.nome_referente,
            volontari: [...volunteerMap.values()],
            prenotazione: primary
              ? {
                  id: primary.id,
                  ora_inizio: normalizeTime(primary.ora_inizio),
                  ora_fine: normalizeTime(primary.ora_fine),
                  stato: primary.stato,
                  canale: primary.canale || null,
                  volontario: primary.volontario
                    ? volunteerSummary(volontariById.get(primary.volontario))
                    : null,
                }
              : null,
            duplicati: duplicates.map((booking) => ({
              id: booking.id,
              ora_inizio: normalizeTime(booking.ora_inizio),
              ora_fine: normalizeTime(booking.ora_fine),
              stato: booking.stato,
              volontario: booking.volontario
                ? volunteerSummary(volontariById.get(booking.volontario))
                : null,
            })),
            consegna: serializeConsegna(delivery),
            ciclo: {
              esito: cycleDelivered ? 'consegnato' : cycleNonRitira ? 'non_venuto' : null,
              mancante: !cycleDelivered && !cycleNonRitira,
            },
          };
        })
        .sort((a, b) => {
          const timeA = a.prenotazione?.ora_inizio || '99:99';
          const timeB = b.prenotazione?.ora_inizio || '99:99';
          if (timeA !== timeB) return timeA.localeCompare(timeB);
          return String(a.nome_referente || '').localeCompare(
            String(b.nome_referente || ''),
            'it',
          );
        });

      const globalCounts = {
        assistiti_attivi: assistitiRows.length,
        ritirati_ciclo: assistitiRows.filter((row) => row.ciclo.esito === 'consegnato').length,
        non_ritira_ciclo: assistitiRows.filter((row) => row.ciclo.esito === 'non_venuto').length,
        senza_notizie: assistitiRows.filter((row) => row.ciclo.mancante).length,
      };

      res.json({
        date,
        cycle: { dates: cycleDates },
        global: globalCounts,
        assistiti: assistitiRows,
        bookings: bookings
          .filter((booking) => booking.stato !== 'annullata')
          .map((booking) => {
            const assistito = assistitiById.get(booking.assistito);
            const volunteer = volontariById.get(booking.volontario);
            const bookingDeliveries = consegneByBooking.get(booking.id) || [];
            const deliveriesByFamily = new Map(
              bookingDeliveries.map((item) => [item.assistito, item]),
            );
            const famiglie = bookingFamilyIds(booking)
              .map((id) => {
                const family = familyOf(assistitiById.get(id));
                if (!family) return null;
                return {
                  ...family,
                  consegna: serializeConsegna(deliveriesByFamily.get(id) || null),
                };
              })
              .filter(Boolean);
            const consegna = bookingDeliveries[0] || null;
            return {
              id: booking.id,
              time: normalizeTime(booking.ora_inizio),
              end: normalizeTime(booking.ora_fine),
              assistito: familyOf(assistito),
              famiglie,
              volontario: volunteer
                ? {
                    id: volunteer.id,
                    email: volunteer.email,
                    nome: volunteer.nome ?? null,
                    cognome: volunteer.cognome ?? null,
                    nome_completo: volunteerFullName(volunteer),
                  }
                : null,
              consegna: serializeConsegna(consegna),
              stato: booking.stato,
              canale: booking.canale || null,
              // Consegna registrata dallo staff senza prenotazione preventiva.
              walkin:
                booking.canale === 'staff' && booking.email_inserita === 'walk-in',
            };
          }),
      });
    }),
  );

  // ------------------------------------------ POST /staff/checkin
  router.post(
    '/staff/checkin',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'manager');
      if (!access) return;
      const userId = access.user;
      const schema = await context.getSchema();
      const bookingId = String(req.body?.booking_id ?? '').trim();
      const esito = String(req.body?.esito ?? '').trim();
      const motivo = req.body?.motivo == null ? null : String(req.body.motivo);
      const assistitoId = String(req.body?.assistito_id ?? '').trim();
      const ritiratoDa = req.body?.ritirato_da == null ? null : String(req.body.ritirato_da).trim() || null;
      const delegato = Boolean(req.body?.delegato);

      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');
      if (!['consegnato', 'non_venuto'].includes(esito)) {
        return sendError(res, 400, 'esito deve essere "consegnato" o "non_venuto".');
      }

      const bookings = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookings.readOne(bookingId);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }

      const familyIds = bookingFamilyIds(booking);
      if (!familyIds.length) {
        return sendError(
          res,
          409,
          'Associa una famiglia alla prenotazione prima di registrare l’esito.',
        );
      }

      let targetIds = familyIds;
      if (assistitoId) {
        if (!isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');
        if (!familyIds.includes(assistitoId)) {
          return sendError(res, 409, 'La famiglia non appartiene a questa prenotazione.');
        }
        const assistiti = makeService(context, schema, 'assistiti');
        let assistito;
        try {
          assistito = await assistiti.readOne(assistitoId);
        } catch {
          return sendError(res, 400, 'Famiglia non trovata.');
        }
        if (assistito.stato !== 'attivo') {
          return sendError(res, 409, 'La famiglia non è attiva.');
        }
        targetIds = [assistitoId];
      }

      const consegne = makeService(context, schema, 'consegne');
      const existing = await consegne.readByQuery({
        filter: { prenotazione: { _eq: bookingId } },
        fields: ['*'],
      });
      const existingForTarget = existing.filter((item) => targetIds.includes(item.assistito));
      if (existingForTarget.length >= targetIds.length) {
        return res.json({
          message: 'Check-in già registrato.',
          consegna: existingForTarget[0],
          consegne: existingForTarget,
          booking: { id: booking.id, stato: booking.stato },
        });
      }

      let operator = String(userId);
      try {
        const user = await makeService(context, schema, 'directus_users').readOne(userId, {
          fields: ['first_name', 'last_name', 'email'],
        });
        operator =
          [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.email || operator;
      } catch (error) {
        context.logger.warn(`[banco-api] nome operatore non recuperato: ${error.message}`);
      }

      const created = [];
      for (const familyId of targetIds) {
        if (existingForTarget.some((item) => item.assistito === familyId)) continue;
        created.push(
          await consegne.readOne(
            await consegne.createOne({
              prenotazione: booking.id,
              assistito: familyId,
              data: booking.data,
              esito,
              motivo,
              operatore: operator,
              ritirato_da: ritiratoDa,
              delegato,
              note: null,
            }),
          ),
        );
      }

      const allDeliveries = [...existing, ...created];
      const newState = computeBookingState(familyIds, allDeliveries, 'attiva');
      await bookings.updateOne(booking.id, {
        stato: newState,
        ...(booking.assistito ? {} : { assistito: familyIds[0] || null }),
      });

      // Se altri volontari avevano prenotato la stessa famiglia nello stesso
      // giorno, evita prenotazioni attive duplicate dopo l'esito registrato.
      if (targetIds.length) {
        const sameDayBookings = await readAll(context, schema, 'prenotazioni', {
          filter: { data: { _eq: booking.data } },
        });
        for (const other of sameDayBookings) {
          if (other.id === booking.id) continue;
          if (!['attiva', 'da_associare'].includes(other.stato)) continue;
          const otherFamilies = bookingFamilyIds(other);
          if (!otherFamilies.length) continue;
          if (!otherFamilies.some((id) => targetIds.includes(id))) continue;
          if (otherFamilies.some((id) => !targetIds.includes(id))) continue;
          await bookings.updateOne(other.id, {
            stato: 'annullata',
            note: `${other.note ? `${other.note}\n` : ''}Annullata per esito registrato sulla prenotazione ${booking.id}.`,
          });
        }
      }

      res.status(201).json({
        message: esito === 'consegnato' ? 'Consegna registrata.' : 'Assenza registrata.',
        consegna: created[0] || existingForTarget[0],
        consegne: allDeliveries,
        booking: { id: booking.id, stato: newState },
      });
    }),
  );

  // ---------------------------------- POST /staff/bookings/:id/associate
  router.post(
    '/staff/bookings/:id/associate',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const bookingId = String(req.params?.id || '').trim();
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');

      const rawIds = Array.isArray(req.body?.assistito_ids)
        ? req.body.assistito_ids
        : [req.body?.assistito_id];
      const assistitoIds = [
        ...new Set(rawIds.map((value) => String(value || '').trim()).filter(Boolean)),
      ];
      if (!assistitoIds.length) {
        return sendError(res, 400, 'Seleziona almeno una famiglia.');
      }
      if (assistitoIds.some((id) => !isUuid(id))) {
        return sendError(res, 400, 'assistito_id non valido.');
      }

      const bookings = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookings.readOne(bookingId);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }
      if (!['attiva', 'da_associare'].includes(booking.stato)) {
        return sendError(res, 409, 'La prenotazione non è più modificabile.');
      }

      const existingDeliveries = await makeService(context, schema, 'consegne').readByQuery({
        filter: { prenotazione: { _eq: bookingId } },
        fields: ['id'],
        limit: 1,
      });
      if (existingDeliveries.length) {
        return sendError(res, 409, 'La prenotazione ha già consegne registrate.');
      }

      const assistitiService = makeService(context, schema, 'assistiti');
      const assistiti = [];
      for (const id of assistitoIds) {
        let assistito;
        try {
          assistito = await assistitiService.readOne(id);
        } catch {
          return sendError(res, 404, 'Famiglia non trovata.');
        }
        if (assistito.stato !== 'attivo') {
          return sendError(res, 409, `La famiglia ${assistito.nome_referente || ''} non è attiva.`.trim());
        }
        assistiti.push(assistito);
      }

      const assignments = [];
      await context.database.transaction(async (trx) => {
        const txBookings = makeService(context, schema, 'prenotazioni', trx);
        await txBookings.updateOne(booking.id, {
          assistito: assistitoIds[0],
          famiglie: assistitoIds,
          stato: 'attiva',
        });

        if (booking.volontario) {
          const txAssignments = makeService(context, schema, 'assegnazioni', trx);
          for (const assistito of assistiti) {
            const existing = await txAssignments.readByQuery({
              filter: {
                volontario: { _eq: booking.volontario },
                assistito: { _eq: assistito.id },
              },
              fields: ['id'],
              limit: 1,
            });
            if (existing.length) {
              assignments.push({ id: existing[0].id, created: false, assistito_id: assistito.id });
            } else {
              const id = await txAssignments.createOne({
                volontario: booking.volontario,
                assistito: assistito.id,
                ruolo: null,
              });
              assignments.push({ id, created: true, assistito_id: assistito.id });
            }
          }
        }
      });

      res.json({
        message: 'Famiglie associate alla prenotazione.',
        booking: {
          id: booking.id,
          assistito: {
            id: assistiti[0].id,
            codice: assistiti[0].codice,
            nome_referente: assistiti[0].nome_referente,
          },
          famiglie: assistiti.map((item) => ({
            id: item.id,
            codice: item.codice,
            nome_referente: item.nome_referente,
          })),
          stato: 'attiva',
        },
        assignment: assignments[0] || null,
        assignments,
      });
    }),
  );

  // -------------------------------------- POST /staff/checkin/undo
  router.post(
    '/staff/checkin/undo',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'manager');
      if (!access) return;
      const userId = access.user;
      const schema = await context.getSchema();
      const bookingId = String(req.body?.booking_id ?? '').trim();
      const assistitoId = String(req.body?.assistito_id ?? '').trim();
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');
      if (assistitoId && !isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');

      const bookings = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookings.readOne(bookingId);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }

      const consegne = makeService(context, schema, 'consegne');
      const rows = await consegne.readByQuery({
        filter: { prenotazione: { _eq: bookingId } },
        fields: ['*'],
      });
      const deliveries = rows.filter(
        (item) =>
          item.esito === 'consegnato' && (!assistitoId || item.assistito === assistitoId),
      );
      if (!deliveries.length) {
        return sendError(res, 409, 'Nessuna consegna da annullare.');
      }

      // Una consegna senza prenotazione esiste solo per il check-in: annullarla
      // significa eliminare la prenotazione creata al volo, così la famiglia
      // torna non prenotata invece di comparire in attesa.
      const isWalkin =
        booking.canale === 'staff' && booking.email_inserita === 'walk-in';
      if (isWalkin) {
        for (const item of rows) {
          await consegne.deleteOne(item.id);
        }
        await bookings.deleteOne(booking.id);
        return res.json({
          message: 'Consegna senza prenotazione annullata.',
          booking: { id: booking.id, stato: null, deleted: true },
          walkin: true,
        });
      }

      const deletedIds = new Set(deliveries.map((item) => item.id));
      for (const item of deliveries) {
        await consegne.deleteOne(item.id);
      }
      const remaining = rows.filter((item) => !deletedIds.has(item.id));
      const familyIds = bookingFamilyIds(booking);
      const previousState = computeBookingState(
        familyIds,
        remaining,
        booking.assistito ? 'attiva' : 'da_associare',
      );
      await bookings.updateOne(booking.id, {
        stato: previousState,
        note: `${booking.note ? `${booking.note}\n` : ''}Check-in annullato dallo staff.`,
      });

      res.json({
        message: 'Check-in annullato.',
        booking: { id: booking.id, stato: previousState },
        walkin: false,
      });
    }),
  );

  // ------------------------------------ POST /staff/bookings/:id/cancel
  router.post(
    '/staff/bookings/:id/cancel',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'booking_id non valido.');

      const bookings = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookings.readOne(id);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }
      if (!['attiva', 'da_associare'].includes(booking.stato)) {
        return sendError(res, 409, 'La prenotazione non è annullabile.');
      }

      await bookings.updateOne(id, {
        stato: 'annullata',
        note: `${booking.note ? `${booking.note}\n` : ''}Annullata dallo staff.`,
      });

      let email = null;
      let volunteer = null;
      if (booking.volontario) {
        try {
          volunteer = await makeService(context, schema, 'volontari').readOne(booking.volontario, {
            fields: ['id', 'nome', 'cognome', 'email'],
          });
          email = volunteer?.email || null;
        } catch (error) {
          context.logger.warn(`[banco-api] email volontario non recuperata: ${error.message}`);
          volunteer = null;
          email = null;
        }
      }
      if (email) {
        const settings = await readSettings(context, schema);
        const families = await bookingFamilyNames(context, schema, booking);
        const variables = bookingVariables({ booking, settings, families, volunteer });
        const rendered = renderNotification(settings, 'prenotazione_annullata', variables);
        const attachment = buildBookingIcsAttachment({
          booking,
          settings,
          families,
          volunteer,
          method: 'CANCEL',
        });
        await notifyEmail(context, schema, {
          to: email,
          subject: rendered.subject,
          body: message || rendered.body,
          attachments: attachment ? [attachment] : [],
        });
      }

      res.json({ message: 'Prenotazione annullata.', booking: { id, stato: 'annullata' } });
    }),
  );

  // ------------------------------------ POST /staff/bookings/:id/message
  router.post(
    '/staff/bookings/:id/message',
    route(async (req, res) => {
      if (!requireLevel(req, res, 'manager')) return;
      const schema = await context.getSchema();
      const id = String(req.params?.id || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!isUuid(id)) return sendError(res, 400, 'booking_id non valido.');
      if (!message) return sendError(res, 400, 'Il messaggio è obbligatorio.');

      const bookings = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookings.readOne(id);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }

      let email = null;
      let volunteer = null;
      if (booking.volontario) {
        try {
          volunteer = await makeService(context, schema, 'volontari').readOne(booking.volontario, {
            fields: ['id', 'nome', 'cognome', 'email'],
          });
          email = volunteer?.email || null;
        } catch (error) {
          context.logger.warn(`[banco-api] email volontario non recuperata: ${error.message}`);
          volunteer = null;
          email = null;
        }
      }
      if (!email) return sendError(res, 409, 'Nessuna email associata alla prenotazione.');

      const settings = await readSettings(context, schema);
      const families = await bookingFamilyNames(context, schema, booking);
      const variables = bookingVariables({ booking, settings, families, volunteer });
      const rendered = renderNotification(settings, 'messaggio_prenotazione', variables);
      await notifyEmail(context, schema, {
        to: email,
        subject: rendered.subject,
        body: message,
      });
      res.json({ message: 'Messaggio registrato.', email });
    }),
  );


  // ------------------------------------------ POST /staff/walkin
  router.post(
    '/staff/walkin',
    route(async (req, res) => {
      const access = requireLevel(req, res, 'manager');
      if (!access) return;
      const userId = access.user;
      const schema = await context.getSchema();
      const assistitoId = String(req.body?.assistito_id ?? '').trim();
      const date = String(req.body?.data || todayRome()).trim();
      const ritiratoDa = req.body?.ritirato_da == null ? null : String(req.body.ritirato_da).trim() || null;
      const delegato = Boolean(req.body?.delegato);
      const note = req.body?.note == null ? null : String(req.body.note).trim() || null;

      if (!isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');
      if (!isValidDate(date)) return sendError(res, 400, 'Data non valida.');

      const assistiti = makeService(context, schema, 'assistiti');
      let assistito;
      try {
        assistito = await assistiti.readOne(assistitoId);
      } catch {
        return sendError(res, 404, 'Famiglia non trovata.');
      }
      if (assistito.stato !== 'attivo') return sendError(res, 409, 'La famiglia non è attiva.');

      const existing = await readAll(context, schema, 'prenotazioni', {
        filter: {
          data: { _eq: date },
          assistito: { _eq: assistitoId },
          stato: { _neq: 'annullata' },
        },
      });
      if (existing.length) {
        return sendError(res, 409, 'La famiglia ha già una prenotazione attiva in questa data.');
      }

      const start = minutesToTime(nowRomeMinutes());
      const bookings = makeService(context, schema, 'prenotazioni');
      const booking = await bookings.readOne(
        await bookings.createOne({
          assistito: assistitoId,
          volontario: null,
          data: date,
          ora_inizio: start,
          ora_fine: addMinutes(start, 3),
          email_inserita: 'walk-in',
          stato: 'ritirata',
          canale: 'staff',
          note: note || 'Consegna senza prenotazione.',
        }),
      );

      let operator = String(userId);
      try {
        const user = await makeService(context, schema, 'directus_users').readOne(userId, {
          fields: ['first_name', 'last_name', 'email'],
        });
        operator =
          [user.first_name, user.last_name].filter(Boolean).join(' ').trim() || user.email || operator;
      } catch (error) {
        context.logger.warn(`[banco-api] nome operatore non recuperato: ${error.message}`);
      }

      const consegne = makeService(context, schema, 'consegne');
      const consegna = await consegne.readOne(
        await consegne.createOne({
          prenotazione: booking.id,
          assistito: assistitoId,
          data: date,
          esito: 'consegnato',
          motivo: null,
          operatore: operator,
          ritirato_da: ritiratoDa,
          delegato,
          note: note || 'Consegna senza prenotazione.',
        }),
      );

      res.status(201).json({
        message: 'Consegna senza prenotazione registrata.',
        booking: { id: booking.id, stato: 'ritirata' },
        consegna,
      });
    }),
  );
}
