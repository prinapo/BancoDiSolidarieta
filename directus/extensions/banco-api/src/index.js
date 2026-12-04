/**
 * Estensione endpoint Directus — API prototipo BancoDiSolidarieta.
 *
 * Montata su /banco-api. Gli endpoint pubblici usano l'accountability admin
 * (la validazione è tutta server-side); gli endpoint staff richiedono un
 * utente autenticato.
 */
const TZ = 'Europe/Rome';
const DEFAULT_VISIBILITY_DAYS = 10;
const BOOKING_CUTOFF_MINUTES = 5;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ------------------------------------------------------------------ utilità

function normalizeTime(value) {
  return String(value ?? '').slice(0, 5);
}

function timeToMinutes(value) {
  const [hours, minutes] = normalizeTime(value).split(':').map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function addMinutes(time, minutes) {
  return minutesToTime(timeToMinutes(time) + minutes);
}

function parseDate(date) {
  return new Date(`${date}T12:00:00Z`);
}

function addDays(date, days) {
  const value = parseDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function diffDays(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000);
}

function weekStart(date) {
  const value = parseDate(date);
  const iso = ((value.getUTCDay() + 6) % 7) + 1;
  return addDays(date, -(iso - 1));
}

function isValidDate(date) {
  if (!ISO_DATE.test(String(date))) return false;
  const parsed = parseDate(date);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

function isValidTime(time) {
  return TIME.test(normalizeTime(time));
}

function todayRome() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function nowRomeMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  return hour * 60 + minute;
}

function dateLabel(date) {
  const label = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseDate(date));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function isUuid(value) {
  return UUID.test(String(value ?? ''));
}

function makeError(status, message, details = {}) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function sendError(res, status, message, details = {}) {
  return res.status(status).json({ message, ...details });
}

// ------------------------------------------------------- accesso Directus

function makeService(context, schema, collection, knex) {
  return new context.services.ItemsService(collection, {
    schema,
    accountability: { admin: true },
    ...(knex ? { knex } : {}),
  });
}

async function readAll(context, schema, collection, query = {}) {
  const service = makeService(context, schema, collection);
  return service.readByQuery({ limit: -1, fields: ['*'], ...query });
}

async function readSettings(context, schema) {
  const rows = await readAll(context, schema, 'impostazioni');
  const map = Object.fromEntries(rows.map((row) => [row.chiave, row.valore]));
  const parsedDays = Number.parseInt(map.giorni_visibilita, 10);
  return {
    visibilityDays: Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : DEFAULT_VISIBILITY_DAYS,
    adminEmail: map.admin_email || 'admin@banco.local',
    publicSlug: map.link_pubblico_slug || 'banco-demo',
  };
}

async function notifyEmail(context, schema, { to, subject, body }) {
  if (!to) return false;
  try {
    const service = makeService(context, schema, 'notifiche_email');
    await service.createOne({
      destinatario: to,
      oggetto: subject,
      corpo: body,
      stato: 'simulata',
    });
    return true;
  } catch (error) {
    context.logger.warn(`[banco-api] notifica email non registrata: ${error.message}`);
    return false;
  }
}

// ------------------------------------------------------- calendario / slot

function makeOccurrence(calendar, date, start, end) {
  const startTime = normalizeTime(start);
  const endTime = normalizeTime(end);
  if (!isValidDate(date) || !isValidTime(startTime) || !isValidTime(endTime)) return null;
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) return null;
  return {
    calendarId: calendar.id,
    nome: calendar.nome,
    date,
    start: startTime,
    end: endTime,
    slot: Math.max(1, Number(calendar.slot_minuti) || 5),
    max: Math.max(1, Number(calendar.max_per_slot) || 3),
  };
}

function regularOccurrences(calendar, from, to) {
  if (calendar.attivo === false || !calendar.data_inizio) return [];
  const interval = Math.max(1, Number(calendar.intervallo_settimane) || 1);
  const days = String(calendar.giorni_settimana || '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => value >= 1 && value <= 7);
  if (!days.length) return [];

  const start = calendar.data_inizio;
  const endLimit = calendar.data_fine && calendar.data_fine < to ? calendar.data_fine : to;
  const anchor = weekStart(start);
  let cursor = anchor;
  if (from > anchor) {
    const weeks = Math.floor(diffDays(anchor, from) / 7);
    cursor = addDays(anchor, Math.floor(weeks / interval) * interval * 7);
  }

  const occurrences = [];
  for (; cursor <= endLimit; cursor = addDays(cursor, interval * 7)) {
    for (const day of days) {
      const date = addDays(cursor, day - 1);
      if (date < start || date < from || date > endLimit) continue;
      const occurrence = makeOccurrence(calendar, date, calendar.ora_inizio, calendar.ora_fine);
      if (occurrence) occurrences.push(occurrence);
    }
  }
  return occurrences;
}

function buildOccurrences(calendars, exceptions, from, to) {
  const byId = new Map(calendars.map((calendar) => [calendar.id, calendar]));
  let occurrences = [];
  for (const calendar of calendars) {
    if (calendar.attivo === false) continue;
    occurrences.push(...regularOccurrences(calendar, from, to));
  }

  for (const exception of exceptions) {
    const calendar = byId.get(exception.calendario);
    if (!calendar || calendar.attivo === false) continue;
    const original = exception.data_originale;

    if (exception.tipo === 'cancellata') {
      occurrences = occurrences.filter(
        (occurrence) => !(occurrence.calendarId === calendar.id && occurrence.date === original),
      );
      continue;
    }

    if (exception.tipo === 'spostata') {
      occurrences = occurrences.filter(
        (occurrence) => !(occurrence.calendarId === calendar.id && occurrence.date === original),
      );
      const newDate = exception.nuova_data || original;
      if (newDate >= from && newDate <= to) {
        const occurrence = makeOccurrence(
          calendar,
          newDate,
          exception.nuova_ora_inizio || calendar.ora_inizio,
          exception.nuova_ora_fine || calendar.ora_fine,
        );
        if (occurrence) occurrences.push(occurrence);
      }
      continue;
    }

    if (exception.tipo === 'straordinaria' && original >= from && original <= to) {
      const occurrence = makeOccurrence(
        calendar,
        original,
        exception.nuova_ora_inizio || calendar.ora_inizio,
        exception.nuova_ora_fine || calendar.ora_fine,
      );
      if (occurrence) occurrences.push(occurrence);
    }
  }

  const unique = new Map();
  for (const occurrence of occurrences) {
    unique.set(`${occurrence.calendarId}|${occurrence.date}|${occurrence.start}`, occurrence);
  }
  return [...unique.values()].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return timeToMinutes(a.start) - timeToMinutes(b.start);
  });
}

function bookedMap(prenotazioni) {
  const map = new Map();
  for (const booking of prenotazioni) {
    if (booking.stato !== 'attiva') continue;
    const key = `${booking.data}|${normalizeTime(booking.ora_inizio)}`;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

function buildSlots(occurrences, booked, today, nowMinutes) {
  const merged = new Map();
  for (const occurrence of occurrences) {
    const start = timeToMinutes(occurrence.start);
    const end = timeToMinutes(occurrence.end);
    for (let cursor = start; cursor + occurrence.slot <= end; cursor += occurrence.slot) {
      const time = minutesToTime(cursor);
      const key = `${occurrence.date}|${time}`;
      const slot = merged.get(key) || {
        date: occurrence.date,
        time,
        end: minutesToTime(cursor + occurrence.slot),
        max: 0,
        slot: occurrence.slot,
      };
      slot.max += occurrence.max;
      slot.end = minutesToTime(Math.max(timeToMinutes(slot.end), cursor + occurrence.slot));
      merged.set(key, slot);
    }
  }

  return [...merged.values()]
    .map((slot) => {
      const count = booked.get(`${slot.date}|${slot.time}`) || 0;
      const inFuture = slot.date > today;
      const sameDay = slot.date === today;
      const withinCutoff = sameDay && timeToMinutes(slot.time) - nowMinutes >= BOOKING_CUTOFF_MINUTES;
      return {
        ...slot,
        booked: count,
        available: (inFuture || withinCutoff) && count < slot.max,
      };
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return timeToMinutes(a.time) - timeToMinutes(b.time);
    });
}

async function loadCalendarData(context, schema) {
  const [calendars, exceptions] = await Promise.all([
    readAll(context, schema, 'calendario_aperture'),
    readAll(context, schema, 'eccezioni_calendario'),
  ]);
  return { calendars, exceptions };
}

function closestSuggestion(slots, time) {
  const target = timeToMinutes(time);
  return slots
    .filter((slot) => slot.available && slot.time !== time)
    .sort((a, b) => {
      const distanceA = Math.abs(timeToMinutes(a.time) - target);
      const distanceB = Math.abs(timeToMinutes(b.time) - target);
      if (distanceA !== distanceB) return distanceA - distanceB;
      return timeToMinutes(a.time) - timeToMinutes(b.time);
    })[0] || null;
}

// ------------------------------------------------------------ viste staff

function lastDeliveryByAssistito(consegne) {
  const map = new Map();
  for (const consegna of consegne) {
    if (consegna.esito !== 'consegnato') continue;
    const previous = map.get(consegna.assistito);
    if (!previous || consegna.data > previous) map.set(consegna.assistito, consegna.data);
  }
  return map;
}

function assistitoSummary(assistito) {
  return {
    id: assistito.id,
    codice: assistito.codice,
    nome_referente: assistito.nome_referente,
    tipo: assistito.tipo,
    stato: assistito.stato,
    indirizzo: assistito.indirizzo ?? null,
    telefono: assistito.telefono ?? null,
  };
}

async function findVolunteerByEmail(context, schema, email) {
  if (!email) return null;
  const volontari = await readAll(context, schema, 'volontari');
  return volontari.find((volunteer) => normalizeEmail(volunteer.email) === email) || null;
}

async function volunteerContext(context, schema, volunteer) {
  if (!volunteer) return { assistiti: [], assignedIds: [] };
  const [assignments, assistiti] = await Promise.all([
    readAll(context, schema, 'assegnazioni', { filter: { volontario: { _eq: volunteer.id } } }),
    readAll(context, schema, 'assistiti'),
  ]);
  const byId = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
  const assigned = assignments
    .map((assignment) => byId.get(assignment.assistito))
    .filter(Boolean)
    .map(assistitoSummary);
  return { assistiti: assigned, assignedIds: assigned.map((assistito) => assistito.id) };
}

function serializeExistingBooking(booking, assistito) {
  return {
    id: booking.id,
    date: booking.data,
    time: normalizeTime(booking.ora_inizio),
    assistito: assistito
      ? { codice: assistito.codice, nome_referente: assistito.nome_referente }
      : null,
  };
}

async function findActiveBookingsForVolunteer(context, schema, volunteer, assignedIds) {
  if (!volunteer && !assignedIds.length) return [];
  const bookings = await readAll(context, schema, 'prenotazioni', {
    filter: { stato: { _in: ['attiva', 'da_associare'] } },
    sort: ['data', 'ora_inizio'],
  });
  return bookings.filter(
    (booking) =>
      (volunteer && booking.volontario === volunteer.id) || assignedIds.includes(booking.assistito),
  );
}

// ------------------------------------------------------------------ router

export default function registerBancoApi(router, context) {
  const { logger } = context;

  const route = (handler) => async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      const status = error.status || 500;
      if (status >= 500) logger.error(`[banco-api] ${req.method} ${req.originalUrl}: ${error.message}`);
      res.status(status).json({
        message: status >= 500 ? 'Errore interno del server.' : error.message,
        ...(error.details || {}),
      });
    }
  };

  const requireStaff = (req, res) => {
    const user = req.accountability?.user;
    if (!user) {
      sendError(res, 401, 'Autenticazione staff richiesta.');
      return null;
    }
    return user;
  };

  // -------------------------------------------------- GET /public/slots
  router.get(
    '/public/slots',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      const today = todayRome();
      const maxDate = addDays(today, settings.visibilityDays);
      const nowMinutes = nowRomeMinutes();
      const email = normalizeEmail(req.query.email);

      if (email && !EMAIL.test(email)) {
        return sendError(res, 400, 'Email non valida.');
      }

      let volunteer = null;
      let assigned = { assistiti: [], assignedIds: [] };
      let existing = null;

      if (email) {
        volunteer = await findVolunteerByEmail(context, schema, email);
        if (volunteer) {
          assigned = await volunteerContext(context, schema, volunteer);
          const activeBookings = await findActiveBookingsForVolunteer(
            context,
            schema,
            volunteer,
            assigned.assignedIds,
          );
          if (activeBookings.length) {
            const assistiti = await readAll(context, schema, 'assistiti');
            const byId = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
            existing = serializeExistingBooking(activeBookings[0], byId.get(activeBookings[0].assistito));
          }
        }
      }

      const { calendars, exceptions } = await loadCalendarData(context, schema);
      const activeCalendars = calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(activeCalendars, exceptions, today, maxDate);
      const bookings = await readAll(context, schema, 'prenotazioni', {
        filter: { stato: { _in: ['attiva', 'da_associare'] } },
      });
      const slots = buildSlots(occurrences, bookedMap(bookings), today, nowMinutes);

      const days = new Map();
      for (const slot of slots) {
        if (!days.has(slot.date)) days.set(slot.date, []);
        days.get(slot.date).push({
          time: slot.time,
          end: slot.end,
          booked: slot.booked,
          max: slot.max,
          available: slot.available,
        });
      }

      res.json({
        days: [...days.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([date, daySlots]) => ({ date, label: dateLabel(date), slots: daySlots })),
        volunteer: volunteer
          ? {
              id: volunteer.id,
              email: volunteer.email,
              nome: volunteer.nome,
              stato: volunteer.stato,
              assistiti: assigned.assistiti,
            }
          : null,
        existing_booking: existing,
      });
    }),
  );

  // ------------------------------------------- POST /public/bookings
  router.post(
    '/public/bookings',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const settings = await readSettings(context, schema);
      const today = todayRome();
      const maxDate = addDays(today, settings.visibilityDays);
      const nowMinutes = nowRomeMinutes();

      const email = normalizeEmail(req.body?.email);
      const codice = String(req.body?.codice_assistito ?? '').trim();
      const date = String(req.body?.date ?? '').trim();
      const time = normalizeTime(req.body?.time);

      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');
      if (!isValidDate(date)) return sendError(res, 400, 'Data non valida (formato YYYY-MM-DD).');
      if (!isValidTime(time)) return sendError(res, 400, 'Ora non valida (formato HH:mm).');
      if (date < today) return sendError(res, 409, 'La data è nel passato.');
      if (date > maxDate) return sendError(res, 409, 'La data è oltre la finestra di prenotazione.');

      let assistito = null;
      if (codice) {
        const assistiti = await readAll(context, schema, 'assistiti');
        assistito = assistiti.find((item) => item.codice === codice) || null;
        if (!assistito) return sendError(res, 400, 'Codice assistito non valido.');
        if (assistito.stato !== 'attivo') {
          return sendError(res, 409, 'L’assistito non è attivo e non può prenotare.');
        }
      }

      const { calendars, exceptions } = await loadCalendarData(context, schema);
      const activeCalendars = calendars.filter((calendar) => calendar.attivo !== false);
      const occurrences = buildOccurrences(activeCalendars, exceptions, date, date);
      const allBookings = await readAll(context, schema, 'prenotazioni', {
        filter: { stato: { _in: ['attiva', 'da_associare'] } },
      });
      const counts = bookedMap(allBookings);
      const slots = buildSlots(occurrences, counts, today, nowMinutes);
      const slot = slots.find((entry) => entry.time === time);

      if (!slot) {
        return sendError(res, 409, 'Lo slot non è in un giorno/orario di apertura.');
      }
      if (!slot.available) {
        const suggested = closestSuggestion(slots, time);
        const message =
          slot.date === today && timeToMinutes(time) - nowMinutes < BOOKING_CUTOFF_MINUTES
            ? 'Si può prenotare solo fino a 5 minuti prima dello slot.'
            : 'Lo slot è pieno.';
        return sendError(res, 409, message, suggested ? { suggested_slot: { time: suggested.time, end: suggested.end } } : {});
      }

      let createdVolunteer = false;
      let volunteer = await findVolunteerByEmail(context, schema, email);
      if (!volunteer) {
        const localPart = email.split('@')[0].replace(/[._-]+/g, ' ').trim();
        const niceName = localPart
          ? localPart.replace(/\b\w/g, (letter) => letter.toUpperCase())
          : 'Nuovo volontario';
        const volunteers = makeService(context, schema, 'volontari');
        volunteer = await volunteers.readOne(
          await volunteers.createOne({
            nome: niceName,
            email,
            telefono: null,
            stato: 'da_verificare',
            user_id: null,
          }),
        );
        createdVolunteer = true;
      }

      const assigned = await volunteerContext(context, schema, volunteer);
      if (
        assistito &&
        !createdVolunteer &&
        assigned.assignedIds.length &&
        !assigned.assignedIds.includes(assistito.id)
      ) {
        return sendError(res, 400, 'L’assistito non è associato a questo volontario.');
      }

      const activeForAssistito = assistito
        ? allBookings.filter(
            (booking) =>
              booking.assistito === assistito.id && ['attiva', 'da_associare'].includes(booking.stato),
          )
        : allBookings.filter(
            (booking) =>
              !booking.assistito &&
              booking.volontario === volunteer.id &&
              ['attiva', 'da_associare'].includes(booking.stato),
          );

      let bookingId = null;
      await context.database.transaction(async (trx) => {
        const bookings = makeService(context, schema, 'prenotazioni', trx);
        for (const previous of activeForAssistito) {
          await bookings.updateOne(previous.id, {
            stato: 'annullata',
            note: `${previous.note ? `${previous.note}\n` : ''}Annullata per riprenotazione.`,
          });
        }
        bookingId = await bookings.createOne({
          assistito: assistito?.id ?? null,
          volontario: volunteer.id,
          data: date,
          ora_inizio: time,
          ora_fine: addMinutes(time, slot.slot),
          email_inserita: email,
          stato: assistito ? 'attiva' : 'da_associare',
          canale: 'link',
          note: null,
          sostituisce: activeForAssistito[0]?.id || null,
        });
      });

      const booking = await makeService(context, schema, 'prenotazioni').readOne(bookingId);

      await notifyEmail(context, schema, {
        to: email,
        subject: 'Prenotazione confermata — Banco di Solidarietà',
        body: [
          `Ciao ${volunteer.nome},`,
          '',
          assistito
            ? `la prenotazione per ${assistito.nome_referente} (${assistito.codice}) è confermata.`
            : 'la prenotazione è confermata. La famiglia sarà associata al ritiro.',
          `Data: ${dateLabel(date)} alle ${time}.`,
          '',
          'Per modificare o annullare la prenotazione riapri il link pubblico.',
        ].join('\n'),
      });

      let adminNotified = false;
      if (createdVolunteer || !assistito) {
        adminNotified = await notifyEmail(context, schema, {
          to: settings.adminEmail,
          subject: 'Nuovo volontario da verificare',
          body: [
            `È stata inserita una prenotazione con una nuova email: ${email}.`,
            `Volontario creato con stato "da_verificare".`,
            `Assistito: ${assistito ? `${assistito.nome_referente} (${assistito.codice})` : 'da associare'}`,
            `Data: ${date}.`,
            '',
            'Verificare il volontario in Directus.',
          ].join('\n'),
        });
      }

      const replaced = activeForAssistito.length > 0;
      res.status(replaced ? 200 : 201).json({
        message: replaced
          ? 'Prenotazione attiva. La prenotazione precedente è stata cancellata.'
          : assistito
            ? 'Prenotazione attiva.'
            : 'Prenotazione attiva. La famiglia sarà associata al ritiro.',
        booking: {
          id: booking.id,
          date: booking.data,
          time: normalizeTime(booking.ora_inizio),
          assistito: assistito
            ? { codice: assistito.codice, nome_referente: assistito.nome_referente }
            : null,
          stato: booking.stato,
        },
        created_volunteer: createdVolunteer,
        admin_notified: adminNotified,
      });
    }),
  );

  // ----------------------------------- POST /public/bookings/cancel
  router.post(
    '/public/bookings/cancel',
    route(async (req, res) => {
      const schema = await context.getSchema();
      const email = normalizeEmail(req.body?.email);
      const bookingId = String(req.body?.booking_id ?? '').trim();

      if (!EMAIL.test(email)) return sendError(res, 400, 'Email non valida.');
      if (!isUuid(bookingId)) return sendError(res, 400, 'booking_id non valido.');

      const volunteer = await findVolunteerByEmail(context, schema, email);
      if (!volunteer) return sendError(res, 404, 'Volontario non trovato.');

      const bookingsService = makeService(context, schema, 'prenotazioni');
      let booking;
      try {
        booking = await bookingsService.readOne(bookingId);
      } catch {
        return sendError(res, 404, 'Prenotazione non trovata.');
      }

      const assigned = await volunteerContext(context, schema, volunteer);
      const ownsBooking =
        booking.volontario === volunteer.id || assigned.assignedIds.includes(booking.assistito);
      if (!ownsBooking) return sendError(res, 403, 'Prenotazione non associata a questa email.');

      if (booking.stato === 'annullata') {
        return res.json({ message: 'Prenotazione già annullata.', booking: { id: booking.id, stato: booking.stato } });
      }
      if (!['attiva', 'da_associare'].includes(booking.stato)) {
        return sendError(res, 409, 'La prenotazione non è più annullabile.');
      }

      await bookingsService.updateOne(booking.id, {
        stato: 'annullata',
        note: `${booking.note ? `${booking.note}\n` : ''}Annullata dal link pubblico.`,
      });

      await notifyEmail(context, schema, {
        to: email,
        subject: 'Prenotazione annullata — Banco di Solidarietà',
        body: `La prenotazione del ${dateLabel(booking.data)} alle ${normalizeTime(booking.ora_inizio)} è stata annullata.`,
      });

      res.json({
        message: 'Prenotazione annullata.',
        booking: { id: booking.id, date: booking.data, time: normalizeTime(booking.ora_inizio), stato: 'annullata' },
      });
    }),
  );

  // ------------------------------------------ GET /staff/overview
  router.get(
    '/staff/overview',
    route(async (req, res) => {
      if (!requireStaff(req, res)) return;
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
      if (!requireStaff(req, res)) return;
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
      const consegnaByBooking = new Map(
        consegne.filter((item) => item.prenotazione).map((item) => [item.prenotazione, item]),
      );

      res.json({
        date,
        bookings: bookings
          .filter((booking) => booking.stato !== 'annullata')
          .map((booking) => {
            const assistito = assistitiById.get(booking.assistito);
            const volunteer = volontariById.get(booking.volontario);
            return {
              id: booking.id,
              time: normalizeTime(booking.ora_inizio),
              end: normalizeTime(booking.ora_fine),
              assistito: assistito
                ? { id: assistito.id, codice: assistito.codice, nome_referente: assistito.nome_referente }
                : null,
              volontario: volunteer ? { id: volunteer.id, email: volunteer.email, nome: volunteer.nome } : null,
              consegna: consegnaByBooking.get(booking.id)
                ? {
                    esito: consegnaByBooking.get(booking.id).esito,
                    motivo: consegnaByBooking.get(booking.id).motivo,
                    ritirato_da: consegnaByBooking.get(booking.id).ritirato_da || null,
                    delegato: Boolean(consegnaByBooking.get(booking.id).delegato),
                  }
                : null,
              stato: booking.stato,
            };
          }),
      });
    }),
  );

  // ------------------------------------------ POST /staff/checkin
  router.post(
    '/staff/checkin',
    route(async (req, res) => {
      const userId = requireStaff(req, res);
      if (!userId) return;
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

      let finalAssistitoId = booking.assistito || null;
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
        finalAssistitoId = assistito.id;
      }
      if (esito === 'consegnato' && !finalAssistitoId) {
        return sendError(res, 400, 'Seleziona la famiglia prima di segnare il pacco consegnato.');
      }

      const consegne = makeService(context, schema, 'consegne');
      const existing = await consegne.readByQuery({
        filter: { prenotazione: { _eq: bookingId } },
        limit: 1,
        fields: ['*'],
      });
      if (existing.length) {
        return res.json({
          message: 'Check-in già registrato.',
          consegna: existing[0],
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
      } catch {
        // fallback sull'id utente
      }

      const consegna = await consegne.readOne(
        await consegne.createOne({
          prenotazione: booking.id,
          assistito: finalAssistitoId,
          data: booking.data,
          esito,
          motivo,
          operatore: operator,
          ritirato_da: ritiratoDa,
          delegato,
          note: null,
        }),
      );
      const newState = esito === 'consegnato' ? 'ritirata' : 'non_ritirata';
      await bookings.updateOne(booking.id, {
        stato: newState,
        ...(finalAssistitoId && finalAssistitoId !== booking.assistito ? { assistito: finalAssistitoId } : {}),
      });

      res.status(201).json({
        message: esito === 'consegnato' ? 'Consegna registrata.' : 'Assenza registrata.',
        consegna,
        booking: { id: booking.id, stato: newState },
      });
    }),
  );

  // ------------------------------------------ GET /staff/assistiti
  router.get(
    '/staff/assistiti',
    route(async (req, res) => {
      if (!requireStaff(req, res)) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const [assistiti, consegne] = await Promise.all([
        readAll(context, schema, 'assistiti', { sort: ['codice'] }),
        readAll(context, schema, 'consegne'),
      ]);
      const lastDelivery = lastDeliveryByAssistito(consegne);

      res.json({
        assistiti: assistiti.map((assistito) => {
          const last = lastDelivery.get(assistito.id) || null;
          const days = last ? diffDays(last, today) : null;
          return {
            ...assistitoSummary(assistito),
            note: assistito.note ?? null,
            ultimo_ritiro: last,
            giorni_da_ultimo_ritiro: days,
            da_ricontattare: assistito.stato === 'attivo' && (!last || days > 21),
          };
        }),
      });
    }),
  );

  // ------------------------------------------- GET /staff/calendar
  router.get(
    '/staff/calendar',
    route(async (req, res) => {
      if (!requireStaff(req, res)) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const settings = await readSettings(context, schema);
      const [calendars, exceptions] = await Promise.all([
        readAll(context, schema, 'calendario_aperture'),
        readAll(context, schema, 'eccezioni_calendario', { sort: ['data_originale'] }),
      ]);
      const upcoming = buildOccurrences(
        calendars.filter((calendar) => calendar.attivo !== false),
        exceptions,
        today,
        addDays(today, settings.visibilityDays),
      ).map((occurrence) => ({
        date: occurrence.date,
        label: dateLabel(occurrence.date),
        start: occurrence.start,
        end: occurrence.end,
        nome: occurrence.nome,
        slot_minuti: occurrence.slot,
        max_per_slot: occurrence.max,
      }));

      res.json({ calendars, exceptions, upcoming });
    }),
  );

  // --------------------------------------------- GET /staff/stats
  router.get(
    '/staff/stats',
    route(async (req, res) => {
      if (!requireStaff(req, res)) return;
      const schema = await context.getSchema();
      const today = todayRome();
      const [assistiti, volontari, prenotazioni, consegne, notifiche] = await Promise.all([
        readAll(context, schema, 'assistiti'),
        readAll(context, schema, 'volontari'),
        readAll(context, schema, 'prenotazioni'),
        readAll(context, schema, 'consegne'),
        readAll(context, schema, 'notifiche_email'),
      ]);

      const countBy = (rows, field) =>
        rows.reduce((accumulator, row) => {
          const key = row[field] || 'n/d';
          accumulator[key] = (accumulator[key] || 0) + 1;
          return accumulator;
        }, {});

      const lastDelivery = lastDeliveryByAssistito(consegne);
      const daRicontattare = assistiti.filter((assistito) => {
        if (assistito.stato !== 'attivo') return false;
        const last = lastDelivery.get(assistito.id);
        return !last || diffDays(last, today) > 21;
      }).length;

      res.json({
        assistiti: {
          totale: assistiti.length,
          per_stato: countBy(assistiti, 'stato'),
        },
        volontari: {
          totale: volontari.length,
          per_stato: countBy(volontari, 'stato'),
        },
        prenotazioni: {
          totale: prenotazioni.length,
          per_stato: countBy(prenotazioni, 'stato'),
          attive_future: prenotazioni.filter(
            (booking) => booking.stato === 'attiva' && booking.data >= today,
          ).length,
        },
        consegne: {
          totale: consegne.length,
          per_esito: countBy(consegne, 'esito'),
        },
        notifiche_email: { totale: notifiche.length },
        da_ricontattare: daRicontattare,
      });
    }),
  );
}
