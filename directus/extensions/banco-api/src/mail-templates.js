/**
 * Catalogo unico di impostazioni e template email.
 *
 * Le impostazioni sono salvate nella collezione Directus `impostazioni`
 * (chiave/valore). I template usano due righe per chiave:
 *   email_<chiave>_oggetto
 *   email_<chiave>_corpo
 * I valori mancanti ricadono sui default definiti qui.
 */

export const EMAIL_SUBJECT_MAX = 200;
export const EMAIL_BODY_MAX = 5000;

export const SETTINGS_FIELDS = Object.freeze([
  {
    key: 'admin_email',
    label: 'Email notifiche staff',
    group: 'general',
    type: 'email',
    max: 255,
    default: 'admin@banco.local',
    hint: 'Riceve le notifiche per nuovi volontari e prenotazioni senza famiglia.',
  },
  {
    key: 'giorni_visibilita',
    label: 'Giorni di visibilità prenotazioni',
    group: 'general',
    type: 'number',
    min: 1,
    max: 60,
    default: '10',
    hint: 'Quanti giorni in avanti mostrare nel calendario pubblico.',
  },
  {
    key: 'nome_banco',
    label: 'Nome del banco',
    group: 'general',
    type: 'text',
    max: 120,
    default: 'Banco di Solidarietà',
    hint: 'Usato nelle email e negli inviti con {{nome_banco}}.',
  },
  {
    key: 'luogo_ritiro',
    label: 'Luogo di ritiro',
    group: 'general',
    type: 'text',
    max: 255,
    default: '',
    hint: 'Indirizzo o luogo mostrato negli inviti calendario e disponibile come {{luogo}}.',
  },
  {
    key: 'link_pubblico_slug',
    label: 'Slug del link pubblico',
    group: 'general',
    type: 'text',
    max: 100,
    default: 'banco-demo',
    hint: 'Identificativo del link pubblico del banco.',
  },
  {
    key: 'ical_titolo',
    label: 'Titolo invito calendario',
    group: 'ical',
    type: 'text',
    max: 200,
    default: 'Ritiro pacco — {{nome_banco}}',
    placeholders: ['nome_banco', 'famiglie', 'data', 'ora', 'luogo'],
    hint: 'Titolo dell’evento nella consegna. La consegna dura sempre 10 minuti.',
  },
  {
    key: 'ical_descrizione',
    label: 'Descrizione invito calendario',
    group: 'ical',
    type: 'textarea',
    max: 1000,
    default: 'Ritiro per {{famiglie}}',
    placeholders: ['nome_banco', 'famiglie', 'data', 'ora', 'luogo'],
    hint: 'Descrizione dell’evento nella consegna. Gli eventi usano titolo, luogo e durata propri.',
  },
]);

export const BOOKING_PLACEHOLDERS = Object.freeze([
  'nome_banco',
  'nome_volontario',
  'famiglie',
  'data',
  'ora',
  'luogo',
]);

export const EVENT_PLACEHOLDERS = Object.freeze([
  'nome_banco',
  'nome',
  'evento',
  'data',
  'ora',
  'ora_inizio',
  'ora_fine',
  'luogo',
  'descrizione',
]);

export const EMAIL_TEMPLATES = Object.freeze([
  {
    key: 'prenotazione_confermata',
    label: 'Conferma prenotazione',
    recipient: 'Email del volontario che prenota',
    placeholders: BOOKING_PLACEHOLDERS,
    defaultSubject: 'Prenotazione confermata — {{nome_banco}}',
    defaultBody: [
      'Ciao {{nome_volontario}},',
      '',
      'la prenotazione per {{famiglie}} è confermata.',
      'Data: {{data}} alle {{ora}}.',
      '',
      'Per modificare o annullare la prenotazione riapri il link pubblico.',
    ].join('\n'),
  },
  {
    key: 'prenotazione_annullata',
    label: 'Annullamento prenotazione',
    recipient: 'Email del volontario',
    placeholders: BOOKING_PLACEHOLDERS,
    defaultSubject: 'Prenotazione annullata — {{nome_banco}}',
    defaultBody: 'La prenotazione del {{data}} alle {{ora}} è stata annullata.',
  },
  {
    key: 'nuovo_volontario_admin',
    label: 'Notifica nuovo volontario allo staff',
    recipient: 'Email notifiche staff (admin_email)',
    placeholders: ['nome_banco', 'email', 'assistiti', 'data', 'ora', 'nome_volontario'],
    defaultSubject: 'Nuovo volontario da verificare',
    defaultBody: [
      'È stata inserita una prenotazione con una nuova email: {{email}}.',
      'Volontario creato con stato "da_verificare".',
      'Assistiti: {{assistiti}}',
      'Data: {{data}} alle {{ora}}.',
      '',
      'Verificare il volontario in Directus.',
    ].join('\n'),
  },
  {
    key: 'messaggio_prenotazione',
    label: 'Oggetto messaggio staff su prenotazione',
    recipient: 'Email del volontario',
    placeholders: ['nome_banco', 'nome_volontario', 'famiglie', 'data', 'ora'],
    subjectOnly: true,
    defaultSubject: 'Messaggio dal Banco di Solidarietà',
    defaultBody: '',
  },
  {
    key: 'messaggio_evento',
    label: 'Oggetto messaggio staff su evento',
    recipient: 'Email degli iscritti all’evento',
    placeholders: ['nome_banco'],
    subjectOnly: true,
    defaultSubject: 'Messaggio dal Banco di Solidarietà',
    defaultBody: '',
  },
  {
    key: 'iscrizione_evento_confermata',
    label: 'Conferma iscrizione evento',
    recipient: 'Email di chi si iscrive all’evento',
    placeholders: EVENT_PLACEHOLDERS,
    defaultSubject: 'Iscrizione confermata — {{nome_banco}}',
    defaultBody: [
      'Ciao {{nome}},',
      '',
      'la tua iscrizione a "{{evento}}" è confermata.',
      'Data: {{data}} alle {{ora}}.',
      '',
      'Trovi l’invito calendario in allegato.',
    ].join('\n'),
  },
  {
    key: 'iscrizione_evento_annullata',
    label: 'Annullamento iscrizione evento',
    recipient: 'Email di chi annulla l’iscrizione',
    placeholders: EVENT_PLACEHOLDERS,
    defaultSubject: 'Iscrizione annullata — {{nome_banco}}',
    defaultBody: 'L’iscrizione a "{{evento}}" del {{data}} alle {{ora}} è stata annullata.',
  },
]);

export function settingsFieldByKey(key) {
  return SETTINGS_FIELDS.find((field) => field.key === key) || null;
}

export function templateByKey(key) {
  return EMAIL_TEMPLATES.find((template) => template.key === key) || null;
}

export function templateStorageKeys(key) {
  return {
    subject: `email_${key}_oggetto`,
    body: `email_${key}_corpo`,
  };
}

export function readSettingsValues(map = {}) {
  const values = {};
  for (const field of SETTINGS_FIELDS) {
    const raw = map[field.key];
    values[field.key] =
      raw !== undefined && raw !== null && String(raw).trim() !== ''
        ? String(raw)
        : field.default;
  }

  const templates = {};
  for (const template of EMAIL_TEMPLATES) {
    const keys = templateStorageKeys(template.key);
    const storedSubject = map[keys.subject];
    const storedBody = map[keys.body];
    templates[template.key] = {
      subject:
        storedSubject !== undefined && storedSubject !== null && String(storedSubject).trim() !== ''
          ? String(storedSubject)
          : template.defaultSubject,
      body: template.subjectOnly
        ? ''
        : storedBody !== undefined && storedBody !== null && String(storedBody).trim() !== ''
          ? String(storedBody)
          : template.defaultBody,
    };
  }

  return { values, templates };
}

export function extractPlaceholders(text) {
  const found = new Set();
  for (const match of String(text ?? '').matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) {
    found.add(match[1]);
  }
  return [...found];
}

export function renderTemplateText(text, variables = {}) {
  if (text === undefined || text === null) return '';
  return String(text).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key) => {
    const value = variables[key];
    return value === undefined || value === null ? '' : String(value);
  });
}

export function renderEmailTemplate(template, stored, variables = {}) {
  const source = template || {};
  const storedSubject = stored?.subject;
  const storedBody = stored?.body;
  const subjectText =
    storedSubject !== undefined && storedSubject !== null && String(storedSubject).trim() !== ''
      ? storedSubject
      : source.defaultSubject || '';
  const bodyText = source.subjectOnly
    ? ''
    : storedBody !== undefined && storedBody !== null && String(storedBody).trim() !== ''
      ? storedBody
      : source.defaultBody || '';

  return {
    subject: renderTemplateText(subjectText, variables),
    body: renderTemplateText(bodyText, variables),
  };
}

export function validateTemplatePlaceholders(text, allowed, label) {
  const unknown = extractPlaceholders(text).filter((key) => !allowed.includes(key));
  if (!unknown.length) return '';
  return `${label}: segnaposto non riconosciuto/i ${unknown
    .map((key) => `{{${key}}}`)
    .join(', ')}. Ammessi: ${allowed.map((key) => `{{${key}}}`).join(', ')}.`;
}

export function renderIcalTemplate(templateText, variables = {}) {
  return renderTemplateText(templateText, variables);
}
