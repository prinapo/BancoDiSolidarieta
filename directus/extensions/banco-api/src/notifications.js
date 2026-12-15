import {
  bookingFamilyIds,
  dateLabel,
  normalizeTime,
  readAll,
  volunteerFullName,
} from './shared.js';
import {
  renderEmailTemplate,
  renderTemplateText,
  templateByKey,
} from './mail-templates.js';
import {
  buildIcs,
  deliveryStartEnd,
  eventStartEnd,
  icsAttachment,
} from './ical.js';

export function uidDomain() {
  const from = String(process.env.EMAIL_FROM || '').trim();
  const emailDomain = from.includes('@') ? from.split('@').pop() : '';
  if (emailDomain) return emailDomain.toLowerCase();
  try {
    const host = new URL(String(process.env.PUBLIC_URL || '')).hostname;
    if (host) return host.toLowerCase();
  } catch {
    // fallback sotto
  }
  return 'bancodisolidarieta.local';
}

export function bookingUid(bookingId) {
  return `prenotazione-${bookingId}@${uidDomain()}`;
}

export function eventUid(eventId) {
  return `evento-${eventId}@${uidDomain()}`;
}

export function organizerEmail(settings) {
  return (
    String(process.env.EMAIL_FROM || '').trim() ||
    settings?.adminEmail ||
    'info@bdsgp2.org'
  );
}

export function renderNotification(settings, templateKey, variables = {}) {
  const template = templateByKey(templateKey);
  if (!template) return { subject: '', body: '' };
  return renderEmailTemplate(
    template,
    settings?.emailTemplates?.[templateKey],
    variables,
  );
}

export async function bookingFamilyNames(context, schema, booking) {
  const ids = bookingFamilyIds(booking || {});
  if (!ids.length) return '';
  const assistiti = await readAll(context, schema, 'assistiti', {
    filter: { id: { _in: ids } },
    fields: ['id', 'nome_referente'],
  });
  const byId = new Map(assistiti.map((assistito) => [assistito.id, assistito]));
  return ids
    .map((id) => byId.get(id)?.nome_referente)
    .filter(Boolean)
    .join(', ');
}

export function bookingVariables({ booking, settings, families = '', volunteer = null }) {
  return {
    nome_banco: settings?.bankName || 'Banco di Solidarietà',
    nome_volontario: volunteerFullName(volunteer) || '',
    famiglie: families || 'la famiglia da associare al ritiro',
    data: dateLabel(booking?.data),
    ora: normalizeTime(booking?.ora_inizio),
    luogo: settings?.pickupLocation || '',
  };
}

export function eventVariables({ event, settings, attendeeName = '' }) {
  const inizio = normalizeTime(event?.ora_inizio);
  const fine = event?.ora_fine ? normalizeTime(event.ora_fine) : '';
  return {
    nome_banco: settings?.bankName || 'Banco di Solidarietà',
    nome: attendeeName || 'partecipante',
    evento: event?.titolo || '',
    data: dateLabel(event?.data),
    ora: fine ? `${inizio}–${fine}` : inizio,
    ora_inizio: inizio,
    ora_fine: fine,
    luogo: event?.luogo || settings?.pickupLocation || '',
    descrizione: event?.descrizione || '',
  };
}

export function buildBookingIcsAttachment({
  booking,
  settings,
  families = '',
  volunteer = null,
  method = 'PUBLISH',
}) {
  const range = deliveryStartEnd(booking);
  if (!range) return null;
  const variables = bookingVariables({ booking, settings, families, volunteer });
  const summary = renderTemplateText(
    settings?.icalTitle || 'Ritiro pacco — {{nome_banco}}',
    variables,
  );
  const description = renderTemplateText(
    settings?.icalDescription || 'Ritiro per {{famiglie}}',
    variables,
  );
  const isCancel = method === 'CANCEL';
  const ics = buildIcs({
    uid: bookingUid(booking.id),
    method: isCancel ? 'CANCEL' : 'PUBLISH',
    status: isCancel ? 'CANCELLED' : 'CONFIRMED',
    sequence: isCancel ? 1 : 0,
    start: range.start,
    end: range.end,
    summary,
    description,
    location: settings?.pickupLocation || '',
    organizerEmail: organizerEmail(settings),
    organizerName: settings?.bankName || 'Banco di Solidarietà',
    attendeeEmail: volunteer?.email || booking?.email_inserita || '',
    attendeeName: volunteerFullName(volunteer) || '',
  });
  return icsAttachment(ics, {
    filename: isCancel ? 'annullamento.ics' : 'invito.ics',
    method: isCancel ? 'CANCEL' : 'PUBLISH',
  });
}

export function buildEventIcsAttachment({
  event,
  settings,
  attendeeEmail = '',
  attendeeName = '',
  method = 'PUBLISH',
}) {
  const range = eventStartEnd(event);
  if (!range) return null;
  const variables = eventVariables({ event, settings, attendeeName });
  const isCancel = method === 'CANCEL';
  const ics = buildIcs({
    uid: eventUid(event.id),
    method: isCancel ? 'CANCEL' : 'PUBLISH',
    status: isCancel ? 'CANCELLED' : 'CONFIRMED',
    sequence: isCancel ? 1 : 0,
    start: range.start,
    end: range.end,
    summary: event.titolo || 'Evento',
    description: event.descrizione || '',
    location: variables.luogo,
    organizerEmail: organizerEmail(settings),
    organizerName: settings?.bankName || 'Banco di Solidarietà',
    attendeeEmail,
    attendeeName,
  });
  return icsAttachment(ics, {
    filename: isCancel ? 'annullamento-evento.ics' : 'invito-evento.ics',
    method: isCancel ? 'CANCEL' : 'PUBLISH',
  });
}

export function buildSampleIcsAttachment(settings, to = '') {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setUTCMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 10 * 60 * 1000);
  const ics = buildIcs({
    uid: `prova-${Date.now()}@${uidDomain()}`,
    method: 'PUBLISH',
    status: 'CONFIRMED',
    start,
    end,
    summary: `Invito di prova — ${settings?.bankName || 'Banco di Solidarietà'}`,
    description: 'Questo è un invito calendario di prova inviato dal portale.',
    location: settings?.pickupLocation || '',
    organizerEmail: organizerEmail(settings),
    organizerName: settings?.bankName || 'Banco di Solidarietà',
    attendeeEmail: to,
  });
  return icsAttachment(ics, { filename: 'invito-prova.ics', method: 'PUBLISH' });
}
