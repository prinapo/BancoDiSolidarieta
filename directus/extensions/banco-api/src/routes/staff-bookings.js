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

      const [bookings, assistiti, volontari, consegne] = await Promise.all([
        readAll(context, schema, 'prenotazioni', {
          filter: { data: { _eq: date } },
          sort: ['ora_inizio'],
        }),
        readAll(context, schema, 'assistiti'),
        readAll(context, schema, 'volontari'),
        readAll(context, schema, 'consegne'),
      ]);
      const assistitiById = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
      const volontariById = new Map(volontari.map((volunteer) => [volunteer.id, volunteer]));
      const familyOf = (assistito) =>
        assistito
          ? { id: assistito.id, codice: assistito.codice, nome_referente: assistito.nome_referente }
          : null;
      const consegneByBooking = new Map();
      for (const item of consegne) {
        if (!item.prenotazione) continue;
        if (!consegneByBooking.has(item.prenotazione)) consegneByBooking.set(item.prenotazione, []);
        consegneByBooking.get(item.prenotazione).push(item);
      }

      res.json({
        date,
        bookings: bookings
          .filter((booking) => booking.stato !== 'annullata')
          .map((booking) => {
            const assistito = assistitiById.get(booking.assistito);
            const volunteer = volontariById.get(booking.volontario);
            const famiglie = bookingFamilyIds(booking)
              .map((id) => familyOf(assistitiById.get(id)))
              .filter(Boolean);
            const bookingDeliveries = consegneByBooking.get(booking.id) || [];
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
              consegna: consegna
                ? {
                    esito: consegna.esito,
                    motivo: consegna.motivo,
                    ritirato_da: consegna.ritirato_da || null,
                    delegato: Boolean(consegna.delegato),
                  }
                : null,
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
      if (assistitoId) {
        if (!isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');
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
        if (!familyIds.length) familyIds.push(assistito.id);
      }
      if (!familyIds.length) {
        return sendError(
          res,
          409,
          'Associa una famiglia alla prenotazione prima di registrare l’esito.',
        );
      }

      const consegne = makeService(context, schema, 'consegne');
      const existing = await consegne.readByQuery({
        filter: { prenotazione: { _eq: bookingId } },
        fields: ['*'],
      });
      if (existing.length >= familyIds.length) {
        return res.json({
          message: 'Check-in già registrato.',
          consegna: existing[0],
          consegne: existing,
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
      for (const familyId of familyIds) {
        if (existing.some((item) => item.assistito === familyId)) continue;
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
      const newState = esito === 'consegnato' ? 'ritirata' : 'non_ritirata';
      await bookings.updateOne(booking.id, {
        stato: newState,
        ...(booking.assistito ? {} : { assistito: familyIds[0] || null }),
      });

      res.status(201).json({
        message: esito === 'consegnato' ? 'Consegna registrata.' : 'Assenza registrata.',
        consegna: created[0] || existing[0],
        consegne: [...existing, ...created],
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
      const assistitoId = String(req.body?.assistito_id || '').trim();
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');
      if (!isUuid(assistitoId)) return sendError(res, 400, 'assistito_id non valido.');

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
      if (bookingFamilyIds(booking).length) {
        return sendError(res, 409, 'La prenotazione ha già una famiglia associata.');
      }

      const assistiti = makeService(context, schema, 'assistiti');
      let assistito;
      try {
        assistito = await assistiti.readOne(assistitoId);
      } catch {
        return sendError(res, 404, 'Famiglia non trovata.');
      }
      if (assistito.stato !== 'attivo') {
        return sendError(res, 409, 'La famiglia non è attiva.');
      }

      let assignmentId = null;
      let assignmentCreated = false;
      await context.database.transaction(async (trx) => {
        const txBookings = makeService(context, schema, 'prenotazioni', trx);
        await txBookings.updateOne(booking.id, {
          assistito: assistitoId,
          famiglie: [assistitoId],
          stato: 'attiva',
        });

        if (booking.volontario) {
          const txAssignments = makeService(context, schema, 'assegnazioni', trx);
          const existing = await txAssignments.readByQuery({
            filter: {
              volontario: { _eq: booking.volontario },
              assistito: { _eq: assistitoId },
            },
            fields: ['id'],
            limit: 1,
          });
          if (existing.length) {
            assignmentId = existing[0].id;
          } else {
            assignmentId = await txAssignments.createOne({
              volontario: booking.volontario,
              assistito: assistitoId,
              ruolo: null,
            });
            assignmentCreated = true;
          }
        }
      });

      res.json({
        message: 'Famiglia associata alla prenotazione.',
        booking: {
          id: booking.id,
          assistito: {
            id: assistito.id,
            codice: assistito.codice,
            nome_referente: assistito.nome_referente,
          },
          famiglie: [
            {
              id: assistito.id,
              codice: assistito.codice,
              nome_referente: assistito.nome_referente,
            },
          ],
          stato: 'attiva',
        },
        assignment: assignmentId ? { id: assignmentId, created: assignmentCreated } : null,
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
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');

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
      const deliveries = rows.filter((item) => item.esito === 'consegnato');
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

      for (const item of deliveries) {
        await consegne.deleteOne(item.id);
      }
      const previousState = booking.assistito ? 'attiva' : 'da_associare';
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
