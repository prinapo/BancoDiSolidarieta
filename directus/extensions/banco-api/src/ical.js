/**
 * Generazione di file iCalendar (RFC 5545) per prenotazioni ed eventi.
 *
 * Le date/ora dell'app sono sempre nel fuso Europe/Rome; l'ICS usa UTC
 * (`Z`) per evitare ambiguità sui client calendario.
 */

export const DELIVERY_DURATION_MINUTES = 10;

const ROME_TIME_ZONE = 'Europe/Rome';
const DEFAULT_EVENT_DURATION_MINUTES = 60;

function romeParts(date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: ROME_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const values = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = Number(part.value);
  }
  return values;
}

/**
 * Converte una data `YYYY-MM-DD` e un'ora `HH:mm` nel fuso Europe/Rome in
 * un oggetto Date UTC. Restituisce null se i valori non sono validi.
 */
export function toUtcDate(dateStr, timeStr) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
  const timeMatch = /^(\d{2}):(\d{2})/.exec(String(timeStr || ''));
  if (!dateMatch || !timeMatch) return null;

  const target = {
    year: Number(dateMatch[1]),
    month: Number(dateMatch[2]),
    day: Number(dateMatch[3]),
    hour: Number(timeMatch[1]),
    minute: Number(timeMatch[2]),
  };
  if (
    target.month < 1 || target.month > 12 || target.day < 1 || target.day > 31 ||
    target.hour > 23 || target.minute > 59
  ) {
    return null;
  }

  const wanted = Date.UTC(
    target.year,
    target.month - 1,
    target.day,
    target.hour,
    target.minute,
    0,
  );
  let timestamp = wanted;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = romeParts(new Date(timestamp));
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    timestamp += wanted - asUtc;
  }
  return new Date(timestamp);
}

export function formatUtcStamp(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function quoteParam(value) {
  const clean = String(value ?? '').replace(/[\r\n]+/g, ' ').trim();
  if (!clean) return '';
  return `"${clean.replace(/"/g, "'")}"`;
}

export function foldIcsLine(line) {
  const text = String(line ?? '');
  if (Buffer.byteLength(text, 'utf8') <= 75) return text;

  let output = '';
  let current = '';
  let currentBytes = 0;
  for (const char of text) {
    const size = Buffer.byteLength(char, 'utf8');
    const limit = output ? 74 : 75;
    if (currentBytes + size > limit) {
      output += `${output ? '\r\n ' : ''}${current}`;
      current = char;
      currentBytes = size;
    } else {
      current += char;
      currentBytes += size;
    }
  }
  output += `${output ? '\r\n ' : ''}${current}`;
  return output;
}

export function buildIcs({
  uid,
  method = 'PUBLISH',
  status = 'CONFIRMED',
  sequence = 0,
  start,
  end,
  summary = '',
  description = '',
  location = '',
  organizerEmail = '',
  organizerName = '',
  attendeeEmail = '',
  attendeeName = '',
  now = new Date(),
  prodId = '-//Banco di Solidarieta//Portale//IT',
} = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    `METHOD:${method}`,
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${formatUtcStamp(now)}`,
    `DTSTART:${formatUtcStamp(start)}`,
    `DTEND:${formatUtcStamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
  ];
  if (description) lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  if (location) lines.push(`LOCATION:${escapeIcsText(location)}`);
  lines.push(`STATUS:${status}`);
  lines.push(`SEQUENCE:${sequence}`);
  if (organizerEmail) {
    const cn = organizerName ? `;CN=${quoteParam(organizerName)}` : '';
    lines.push(`ORGANIZER${cn}:mailto:${organizerEmail}`);
  }
  if (attendeeEmail) {
    const cn = attendeeName ? `;CN=${quoteParam(attendeeName)}` : '';
    lines.push(`ATTENDEE${cn};RSVP=FALSE:mailto:${attendeeEmail}`);
  }
  lines.push('END:VEVENT', 'END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function icsAttachment(ics, { filename = 'invito.ics', method = 'PUBLISH' } = {}) {
  return {
    filename,
    content: ics,
    contentType: `text/calendar; charset=utf-8; method=${method}`,
  };
}

/** La consegna occupa sempre 10 minuti nell'invito calendario. */
export function deliveryStartEnd(booking) {
  const start = toUtcDate(booking?.data, booking?.ora_inizio);
  if (!start) return null;
  return {
    start,
    end: new Date(start.getTime() + DELIVERY_DURATION_MINUTES * 60 * 1000),
  };
}

/**
 * Gli eventi occupano l'intera durata dichiarata. Se `ora_fine` manca o non
 * è successiva a `ora_inizio`, si usa un'ora come fallback.
 */
export function eventStartEnd(event) {
  const start = toUtcDate(event?.data, event?.ora_inizio);
  if (!start) return null;
  let end = event?.ora_fine ? toUtcDate(event.data, event.ora_fine) : null;
  if (!end || end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + DEFAULT_EVENT_DURATION_MINUTES * 60 * 1000);
  }
  return { start, end };
}
