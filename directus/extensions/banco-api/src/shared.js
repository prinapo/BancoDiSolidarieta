import {
  addMinutes,
  isValidDate,
  isValidTime,
  minutesToTime,
  normalizeTime,
  parseDate,
  timeToMinutes,
} from './time.js';
import { readSettingsValues } from './mail-templates.js';

export {
  addMinutes,
  isValidDate,
  isValidTime,
  minutesToTime,
  normalizeTime,
  parseDate,
  timeToMinutes,
};

export const TZ = 'Europe/Rome';
export const DEFAULT_VISIBILITY_DAYS = 10;
export const BOOKING_CUTOFF_MINUTES = 5;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ------------------------------------------------------------------ utilità

export function addDays(date, days) {
  const value = parseDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function diffDays(to, from) {
  return Math.round((parseDate(to) - parseDate(from)) / 86400000);
}

export function todayRome() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function weekStart(dateString) {
  const date = parseDate(dateString);
  const day = date.getUTCDay();
  return addDays(dateString, -((day === 0 ? 7 : day) - 1));
}

export function nowRomeMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const read = (type) => Number(parts.find((part) => part.type === type)?.value || 0);
  return read('hour') * 60 + read('minute');
}

export function dateLabel(date) {
  const label = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseDate(date));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function normalizeEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

export function isUuid(value) {
  return UUID.test(String(value ?? ''));
}

export function makeError(status, message, details = {}) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

export function sendError(res, status, message, details = {}) {
  return res.status(status).json({ message, ...details });
}

// ------------------------------------------------------- accesso Directus

export function makeService(context, schema, collection, knex) {
  return new context.services.ItemsService(collection, {
    schema,
    accountability: { admin: true },
    ...(knex ? { knex } : {}),
  });
}

export async function readAll(context, schema, collection, query = {}) {
  const service = makeService(context, schema, collection);
  return service.readByQuery({ limit: -1, fields: ['*'], ...query });
}

export async function readSettings(context, schema) {
  const rows = await readAll(context, schema, 'impostazioni');
  const map = Object.fromEntries(rows.map((row) => [row.chiave, row.valore]));
  const { values, templates } = readSettingsValues(map);
  const parsedDays = Number.parseInt(values.giorni_visibilita, 10);
  return {
    visibilityDays: Number.isFinite(parsedDays) && parsedDays > 0 ? parsedDays : DEFAULT_VISIBILITY_DAYS,
    adminEmail: values.admin_email || 'admin@banco.local',
    publicSlug: values.link_pubblico_slug || 'banco-demo',
    bankName: values.nome_banco || 'Banco di Solidarietà',
    pickupLocation: values.luogo_ritiro || '',
    icalTitle: values.ical_titolo,
    icalDescription: values.ical_descrizione,
    values,
    emailTemplates: templates,
  };
}

export function isEmailConfigured() {
  return (
    String(process.env.EMAIL_TRANSPORT || '').trim().toLowerCase() === 'smtp' &&
    Boolean(String(process.env.EMAIL_SMTP_HOST || '').trim()) &&
    Boolean(String(process.env.EMAIL_FROM || '').trim())
  );
}

export async function notifyEmail(context, schema, { to, subject, body, attachments = [] }) {
  if (!to) return false;

  const configured = isEmailConfigured();
  let stato = 'simulata';
  let sendError = null;

  if (configured) {
    try {
      const mailer = new context.services.MailService({
        schema,
        accountability: { admin: true },
      });
      const payload = { to, subject, text: body };
      if (Array.isArray(attachments) && attachments.length) {
        payload.attachments = attachments;
      }
      await mailer.send(payload);
      stato = 'inviata';
    } catch (error) {
      stato = 'errore';
      sendError = error.message;
      context.logger.error(`[banco-api] invio email fallito: ${error.message}`);
    }
  }

  try {
    const service = makeService(context, schema, 'notifiche_email');
    await service.createOne({
      destinatario: to,
      oggetto: subject,
      corpo: sendError ? `${body}\n\n[Errore invio: ${sendError}]` : body,
      stato,
    });
    return stato !== 'errore';
  } catch (error) {
    context.logger.warn(`[banco-api] notifica email non registrata: ${error.message}`);
    return false;
  }
}

// ------------------------------------------------------- calendario / slot

export function makeOccurrence(calendar, date, start, end) {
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

export function regularOccurrences(calendar, from, to) {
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

export function buildOccurrences(calendars, exceptions, from, to) {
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

export function bookedMap(prenotazioni) {
  const map = new Map();
  for (const booking of prenotazioni) {
    if (!['attiva', 'da_associare'].includes(booking.stato)) continue;
    const key = `${booking.data}|${normalizeTime(booking.ora_inizio)}`;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

export function buildSlots(occurrences, booked, today, nowMinutes) {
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

export async function loadCalendarData(context, schema) {
  const [calendars, exceptions] = await Promise.all([
    readAll(context, schema, 'calendario_aperture'),
    readAll(context, schema, 'eccezioni_calendario'),
  ]);
  return { calendars, exceptions };
}

export function closestSuggestion(slots, time) {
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

export function lastDeliveryByAssistito(consegne) {
  const map = new Map();
  for (const consegna of consegne) {
    if (consegna.esito !== 'consegnato') continue;
    const previous = map.get(consegna.assistito);
    if (!previous || consegna.data > previous) map.set(consegna.assistito, consegna.data);
  }
  return map;
}

export function volunteerFullName(volunteer) {
  if (!volunteer) return '';
  const nome = String(volunteer.nome || '').trim();
  const cognome = String(volunteer.cognome || '').trim();
  return [nome, cognome].filter(Boolean).join(' ') || nome;
}

export function assistitoSummary(assistito) {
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

export async function findVolunteerByEmail(context, schema, email) {
  if (!email) return null;
  const volontari = await readAll(context, schema, 'volontari');
  return volontari.find((volunteer) => normalizeEmail(volunteer.email) === email) || null;
}

export async function volunteerContext(context, schema, volunteer) {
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

export function bookingFamilyIds(booking) {
  const ids = Array.isArray(booking?.famiglie) ? booking.famiglie.filter(Boolean) : [];
  if (ids.length) return [...new Set(ids)];
  return booking?.assistito ? [booking.assistito] : [];
}

export function serializeExistingBooking(booking, assistito, assistitiById = new Map()) {
  const famiglie = bookingFamilyIds(booking)
    .map((id) => assistitiById.get(id))
    .filter(Boolean)
    .map((item) => ({ codice: item.codice, nome_referente: item.nome_referente }));
  return {
    id: booking.id,
    date: booking.data,
    time: normalizeTime(booking.ora_inizio),
    assistito: assistito
      ? { codice: assistito.codice, nome_referente: assistito.nome_referente }
      : null,
    famiglie,
  };
}

export async function findActiveBookingsForVolunteer(context, schema, volunteer, assignedIds) {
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



export function makeRoute(logger) {
  return (handler) => async (req, res) => {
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
}

// --------------------------------------------------- livelli applicativi
//
// Tre livelli applicativi sopra l'autenticazione Directus:
//   volontario < manager < admin
//
// Il livello dipende dal ruolo Directus e dalle policy collegate (via
// `directus_access`). Il ruolo `Admin` e qualunque policy con
// `admin_access = true` (es. `Administrator`) valgono `admin`.

export const LEVELS = { volontario: 1, manager: 2, admin: 3 };

async function policiesFor(db, { roleId, userId }) {
  if (!roleId && !userId) return [];
  const query = db('directus_access as access')
    .join('directus_policies as policy', 'policy.id', 'access.policy')
    .select('policy.id', 'policy.name', 'policy.admin_access');
  if (roleId && userId) {
    query.where((builder) => builder.where('access.role', roleId).orWhere('access.user', userId));
  } else if (roleId) {
    query.where('access.role', roleId);
  } else {
    query.where('access.user', userId);
  }
  return query;
}

export async function resolveUserLevel(context, schema, userId) {
  if (!userId) return 'volontario';
  const db = context.database;
  let user = null;
  try {
    user = await db('directus_users').select('id', 'role', 'status').where({ id: userId }).first();
  } catch (error) {
    context.logger.warn(`[banco-api] livello utente non risolto: ${error.message}`);
    return 'volontario';
  }
  if (!user) return 'volontario';

  let role = null;
  if (user.role) {
    try {
      role = await db('directus_roles').select('id', 'name').where({ id: user.role }).first();
    } catch (error) {
      context.logger.warn(`[banco-api] ruolo non letto: ${error.message}`);
    }
  }

  let policies = [];
  try {
    policies = await policiesFor(db, { roleId: user.role, userId });
  } catch (error) {
    context.logger.warn(`[banco-api] policy non lette: ${error.message}`);
  }

  if (role?.name === 'Admin' || policies.some((policy) => policy.admin_access === true)) {
    return 'admin';
  }
  if (role?.name === 'Manager') return 'manager';
  return 'volontario';
}

export async function resolveMustChangePassword(context, userId) {
  if (!userId) return false;
  try {
    const user = await context.database('directus_users')
      .select('must_change_password')
      .where({ id: userId })
      .first();
    return Boolean(user?.must_change_password);
  } catch {
    // Campo non ancora creato: nessun blocco.
    return false;
  }
}

/**
 * Richiede il livello minimo. Ritorna `{ user, level }` oppure `null`
 * (dopo aver già inviato 401/403). Richiede che il middleware abbia
 * impostato `req.bancoLevel`; in assenza, fallisce chiuso su `volontario`.
 */
export function requireLevel(req, res, minimum = 'volontario') {
  const user = req.accountability?.user;
  if (!user) {
    sendError(res, 401, 'Autenticazione richiesta.');
    return null;
  }
  const level = req.bancoLevel || 'volontario';
  const required = LEVELS[minimum] || LEVELS.volontario;
  if ((LEVELS[level] || 0) < required) {
    sendError(res, 403, 'Permessi insufficienti.');
    return null;
  }
  if (req.bancoMustChangePassword) {
    const path = String(req.originalUrl || '').split('?')[0].replace(/\/$/, '');
    const allowed =
      path === '/banco-api/staff/me' || path === '/banco-api/staff/me/password';
    if (!allowed) {
      sendError(res, 403, 'Cambio password richiesto.');
      return null;
    }
  }
  return { user, level };
}
