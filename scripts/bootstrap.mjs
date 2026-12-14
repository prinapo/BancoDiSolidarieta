#!/usr/bin/env node
/**
 * Crea lo schema Directus del prototipo BancoDiSolidarieta.
 *
 * Idempotente: le collezioni/campi/relazioni già presenti vengono saltati.
 * Uso: node scripts/bootstrap.mjs
 */
import {
  login,
  request,
  waitForDirectus,
} from './lib/directus.mjs';

const select = (choices) => ({
  interface: 'select-dropdown',
  options: { choices },
});

const choices = {
  tipoAssistito: [
    { text: 'Singolo', value: 'singolo' },
    { text: 'Famiglia', value: 'famiglia' },
  ],
  statoAssistito: [
    { text: 'Attivo', value: 'attivo' },
    { text: 'Sospeso', value: 'sospeso' },
    { text: 'Terminato', value: 'terminato' },
  ],
  statoVolontario: [
    { text: 'Attivo', value: 'attivo' },
    { text: 'Da verificare', value: 'da_verificare' },
    { text: 'Sospeso', value: 'sospeso' },
  ],
  tipoEccezione: [
    { text: 'Cancellata', value: 'cancellata' },
    { text: 'Spostata', value: 'spostata' },
    { text: 'Straordinaria', value: 'straordinaria' },
  ],
  statoPrenotazione: [
    { text: 'Attiva', value: 'attiva' },
    { text: 'Da associare', value: 'da_associare' },
    { text: 'Annullata', value: 'annullata' },
    { text: 'Ritirata', value: 'ritirata' },
    { text: 'Non ritirata', value: 'non_ritirata' },
  ],
  canalePrenotazione: [
    { text: 'App', value: 'app' },
    { text: 'Link pubblico', value: 'link' },
    { text: 'Staff', value: 'staff' },
  ],
  esitoConsegna: [
    { text: 'Consegnato', value: 'consegnato' },
    { text: 'Non venuto', value: 'non_venuto' },
  ],
  tipoEvento: [
    { text: 'Scarico camion', value: 'scarico_camion' },
    { text: 'Pulizia banco', value: 'pulizia_banco' },
    { text: 'Altro', value: 'altro' },
  ],
  statoNotifica: [
    { text: 'Simulata', value: 'simulata' },
    { text: 'Inviata', value: 'inviata' },
    { text: 'Errore', value: 'errore' },
  ],
};

const primaryKey = {
  field: 'id',
  type: 'uuid',
  meta: { hidden: true, readonly: true, interface: 'input', special: ['uuid'] },
  schema: { is_primary_key: true, has_auto_increment: false },
};

const string = (field, { nullable = true, unique = false, max = 255, interface: ui = 'input', options, note } = {}) => ({
  field,
  type: 'string',
  meta: { interface: ui, options, note },
  schema: { max_length: max, is_nullable: nullable, is_unique: unique },
});

const text = (field, { note } = {}) => ({
  field,
  type: 'text',
  meta: { interface: 'input-multiline', note },
  schema: {},
});

const jsonField = (field, { note } = {}) => ({
  field,
  type: 'json',
  meta: {
    interface: 'input-code',
    options: { language: 'json' },
    note,
  },
  schema: {},
});

const dateField = (field, { nullable = true, note } = {}) => ({
  field,
  type: 'date',
  meta: { interface: 'datetime', display: 'datetime', note },
  schema: { is_nullable: nullable },
});

const timestampCreated = (field = 'date_created') => ({
  field,
  type: 'timestamp',
  meta: {
    interface: 'datetime',
    display: 'datetime',
    special: ['date-created'],
    readonly: true,
    hidden: true,
  },
  schema: { is_nullable: true },
});

const integer = (field, { default: defaultValue, nullable = true, note } = {}) => ({
  field,
  type: 'integer',
  meta: { interface: 'input', note },
  schema: { default_value: defaultValue, is_nullable: nullable },
});

const boolean = (field, { default: defaultValue = true, note } = {}) => ({
  field,
  type: 'boolean',
  meta: { interface: 'boolean', note },
  schema: { default_value: defaultValue, is_nullable: false },
});

const m2o = (field, { nullable = true, template, note } = {}) => ({
  field,
  type: 'uuid',
  meta: {
    interface: 'select-dropdown-m2o',
    special: ['m2o'],
    display: 'related-values',
    options: template ? { template } : undefined,
    note,
  },
  schema: { is_nullable: nullable },
});

const collections = [
  {
    collection: 'assistiti',
    meta: {
      icon: 'people',
      note: 'Nuclei familiari e assistiti singoli (dati demo)',
      display_template: '{{nome_referente}} ({{codice}})',
      sort_field: 'codice',
    },
    fields: [
      primaryKey,
      string('codice', { nullable: false, unique: true, max: 50, note: 'Codice interno, es. FAM-001' }),
      string('nome_referente', { nullable: false, note: 'Nome del referente o della famiglia' }),
      {
        field: 'tipo',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.tipoAssistito } },
        schema: { max_length: 20, is_nullable: false, default_value: 'famiglia' },
      },
      {
        field: 'stato',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.statoAssistito } },
        schema: { max_length: 20, is_nullable: false, default_value: 'attivo' },
      },
      string('indirizzo', { max: 255 }),
      string('telefono', { max: 50 }),
      string('codice_fascicolo', { max: 50, note: 'Codice fascicolo ufficiale' }),
      string('codice_fiscale', { max: 16, unique: true, note: 'Codice fiscale del referente' }),
      dateField('data_nascita'),
      string('luogo_nascita', { max: 100 }),
      string('sesso', { max: 20 }),
      boolean('ufficiale', { default: false, note: 'Presente nell’elenco ufficiale' }),
      text('note'),
    ],
  },
  {
    collection: 'volontari',
    meta: {
      icon: 'volunteer_activism',
      note: 'Volontari del banco (dati demo)',
      display_template: '{{nome}}',
      sort_field: 'nome',
    },
    fields: [
      primaryKey,
      string('nome', { nullable: false }),
      string('cognome', { max: 255 }),
      string('email', { nullable: true, unique: false, max: 255 }),
      string('telefono', { max: 50 }),
      text('note', { note: 'Note sul volontario (email condivise, provenienza, ecc.)' }),
      {
        field: 'stato',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.statoVolontario } },
        schema: { max_length: 20, is_nullable: false, default_value: 'attivo' },
      },
      m2o('user_id', { note: 'Utente Directus collegato (opzionale)' }),
    ],
  },
  {
    collection: 'assegnazioni',
    meta: {
      icon: 'link',
      note: 'Assegnazione volontario ↔ assistito',
    },
    fields: [
      primaryKey,
      m2o('volontario', { nullable: false, template: '{{nome}}' }),
      m2o('assistito', { nullable: false, template: '{{nome_referente}}' }),
      string('ruolo', { max: 100 }),
    ],
  },
  {
    collection: 'calendario_aperture',
    meta: {
      icon: 'calendar_month',
      note: 'Regole di apertura ricorrenti del banco',
      display_template: '{{nome}}',
    },
    fields: [
      primaryKey,
      string('nome', { nullable: false }),
      string('giorni_settimana', {
        nullable: false,
        max: 50,
        note: 'Giorni ISO separati da virgola: 1=lunedì … 7=domenica',
      }),
      integer('intervallo_settimane', { default: 2, nullable: false, note: 'Ogni quante settimane si apre' }),
      dateField('data_inizio', { nullable: false }),
      dateField('data_fine'),
      string('ora_inizio', { nullable: false, max: 5 }),
      string('ora_fine', { nullable: false, max: 5 }),
      integer('slot_minuti', { default: 3, nullable: false }),
      integer('max_per_slot', { default: 3, nullable: false }),
      boolean('attivo', { default: true }),
    ],
  },
  {
    collection: 'eccezioni_calendario',
    meta: {
      icon: 'event_busy',
      note: 'Eccezioni a una singola occorrenza del calendario',
    },
    fields: [
      primaryKey,
      m2o('calendario', { nullable: false, template: '{{nome}}' }),
      dateField('data_originale', { nullable: false }),
      {
        field: 'tipo',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.tipoEccezione } },
        schema: { max_length: 20, is_nullable: false },
      },
      dateField('nuova_data'),
      string('nuova_ora_inizio', { max: 5 }),
      string('nuova_ora_fine', { max: 5 }),
      text('note'),
    ],
  },
  {
    collection: 'eventi_calendario',
    meta: {
      icon: 'event',
      note: 'Eventi del banco: scarico camion, pulizia, ecc.',
      display_template: '{{titolo}}',
      sort_field: 'data',
    },
    fields: [
      primaryKey,
      string('titolo', { nullable: false }),
      {
        field: 'tipo',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.tipoEvento } },
        schema: { max_length: 30, is_nullable: false, default_value: 'altro' },
      },
      dateField('data', { nullable: false }),
      string('ora_inizio', { max: 5, nullable: false }),
      string('ora_fine', { max: 5 }),
      string('colore', { max: 7, nullable: false, note: 'Colore hex personalizzato (vuoto = colore dal tema per tipo)' }),
      string('luogo', { max: 255 }),
      text('descrizione'),
      boolean('attivo', { default: true }),
      timestampCreated(),
    ],
  },
  {
    collection: 'iscrizioni_eventi',
    meta: {
      icon: 'group_add',
      note: 'Iscrizioni agli eventi del banco',
      sort_field: 'date_created',
    },
    fields: [
      primaryKey,
      m2o('evento', { nullable: false, template: '{{titolo}}' }),
      string('email', { nullable: false, max: 255 }),
      string('nome', { max: 255 }),
      text('note'),
      timestampCreated(),
    ],
  },
  {
    collection: 'prenotazioni',
    meta: {
      icon: 'event_available',
      note: 'Prenotazioni dei ritiri',
      display_template: '{{data}} {{ora_inizio}} — {{email_inserita}}',
      sort_field: 'data',
    },
    fields: [
      primaryKey,
      m2o('assistito', { nullable: true, note: 'Può essere nullo se la famiglia non è nota alla prenotazione', template: '{{nome_referente}} ({{codice}})' }),
      jsonField('famiglie', { note: 'Famiglie incluse nella prenotazione (array di id)' }),
      m2o('volontario', { note: 'Volontario che ha prenotato' }),
      dateField('data', { nullable: false }),
      string('ora_inizio', { nullable: false, max: 5 }),
      string('ora_fine', { nullable: false, max: 5 }),
      string('email_inserita', { nullable: false, unique: false }),
      {
        field: 'stato',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.statoPrenotazione } },
        schema: { max_length: 20, is_nullable: false, default_value: 'attiva' },
      },
      {
        field: 'canale',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.canalePrenotazione } },
        schema: { max_length: 20, is_nullable: false, default_value: 'link' },
      },
      text('note'),
      m2o('sostituisce', { note: 'Prenotazione precedente sostituita (ripescaggio)' }),
      timestampCreated(),
    ],
  },
  {
    collection: 'consegne',
    meta: {
      icon: 'inventory_2',
      note: 'Esito reale della distribuzione',
      sort_field: 'data',
    },
    fields: [
      primaryKey,
      m2o('prenotazione'),
      m2o('assistito', { nullable: true, note: 'Può essere nullo se la famiglia non è nota alla prenotazione', template: '{{nome_referente}} ({{codice}})' }),
      dateField('data', { nullable: false }),
      {
        field: 'esito',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.esitoConsegna } },
        schema: { max_length: 20, is_nullable: false },
      },
      string('motivo', { max: 255 }),
      string('operatore', { max: 255 }),
      string('ritirato_da', { max: 255, note: 'Persona che ha fisicamente ritirato il pacco' }),
      boolean('delegato', { default: false, note: 'Il ritiro è stato fatto da un delegato' }),
      text('note'),
    ],
  },
  {
    collection: 'notifiche_email',
    meta: {
      icon: 'mail',
      note: 'Email simulate del prototipo (log)',
      sort_field: 'date_created',
    },
    fields: [
      primaryKey,
      string('destinatario', { nullable: false }),
      string('oggetto', { nullable: false }),
      text('corpo'),
      {
        field: 'stato',
        type: 'string',
        meta: { interface: 'select-dropdown', options: { choices: choices.statoNotifica } },
        schema: { max_length: 20, is_nullable: false, default_value: 'simulata' },
      },
      timestampCreated(),
    ],
  },
  {
    collection: 'impostazioni',
    meta: {
      icon: 'settings',
      note: 'Impostazioni applicative chiave/valore',
      display_template: '{{chiave}}',
    },
    fields: [
      primaryKey,
      string('chiave', { nullable: false, unique: true, max: 100 }),
      text('valore'),
    ],
  },
];

const relations = [
  { collection: 'volontari', field: 'user_id', related_collection: 'directus_users', on_delete: 'SET NULL' },
  { collection: 'assegnazioni', field: 'volontario', related_collection: 'volontari', on_delete: 'CASCADE' },
  { collection: 'assegnazioni', field: 'assistito', related_collection: 'assistiti', on_delete: 'CASCADE' },
  { collection: 'eccezioni_calendario', field: 'calendario', related_collection: 'calendario_aperture', on_delete: 'CASCADE' },
  { collection: 'iscrizioni_eventi', field: 'evento', related_collection: 'eventi_calendario', on_delete: 'CASCADE' },
  { collection: 'prenotazioni', field: 'assistito', related_collection: 'assistiti', on_delete: 'NO ACTION' },
  { collection: 'prenotazioni', field: 'volontario', related_collection: 'volontari', on_delete: 'SET NULL' },
  { collection: 'prenotazioni', field: 'sostituisce', related_collection: 'prenotazioni', on_delete: 'SET NULL' },
  { collection: 'consegne', field: 'prenotazione', related_collection: 'prenotazioni', on_delete: 'SET NULL' },
  { collection: 'consegne', field: 'assistito', related_collection: 'assistiti', on_delete: 'NO ACTION' },
];

async function ensureCollection(token, definition) {
  const { status } = await request(`/collections/${definition.collection}`, { token, expectStatus: [403, 404] });
  if (status === 200) {
    const { data } = await request(`/fields/${definition.collection}`, { token });
    const existing = new Set((data?.data ?? []).map((field) => field.field));
    const missing = definition.fields.filter((field) => !existing.has(field.field));
    for (const field of missing) {
      await request(`/fields/${definition.collection}`, { method: 'POST', token, body: field });
      console.log(`  + campo ${definition.collection}.${field.field}`);
    }
    if (!missing.length) console.log(`= ${definition.collection} già presente`);
    return;
  }

  await request('/collections', {
    method: 'POST',
    token,
    body: {
      collection: definition.collection,
      meta: definition.meta,
      schema: {},
      fields: definition.fields,
    },
  });
  console.log(`+ collezione ${definition.collection}`);
}

function relationKey(relation) {
  return `${relation.collection}.${relation.field}`;
}

async function ensureUserFields(token) {
  const { data } = await request('/fields/directus_users', { token });
  const existing = new Set((data?.data ?? []).map((field) => field.field));
  const definitions = [
    {
      field: 'must_change_password',
      type: 'boolean',
      meta: { interface: 'boolean', note: 'Richiedi cambio password al prossimo accesso' },
      schema: { default_value: false, is_nullable: false },
    },
  ];
  for (const definition of definitions) {
    if (existing.has(definition.field)) {
      console.log(`= campo directus_users.${definition.field} già presente`);
      continue;
    }
    await request('/fields/directus_users', {
      method: 'POST',
      token,
      body: definition,
    });
    console.log(`+ campo directus_users.${definition.field}`);
  }
}

async function ensureRelations(token) {
  const { data } = await request('/relations', { token });
  const existing = new Set((data?.data ?? []).map((relation) => relationKey(relation)));
  for (const relation of relations) {
    if (existing.has(relationKey(relation))) {
      console.log(`= relazione ${relationKey(relation)} già presente`);
      continue;
    }
    await request('/relations', {
      method: 'POST',
      token,
      body: {
        collection: relation.collection,
        field: relation.field,
        related_collection: relation.related_collection,
        meta: {
          many_collection: relation.collection,
          many_field: relation.field,
          one_collection: relation.related_collection,
          one_field: null,
          one_deselect_action: 'nullify',
        },
        schema: { on_delete: relation.on_delete },
      },
    });
    console.log(`+ relazione ${relationKey(relation)} → ${relation.related_collection}`);
  }
}

async function main() {
  console.log('BancoDiSolidarieta — bootstrap schema Directus');
  await waitForDirectus();
  const token = await login();

  for (const definition of collections) {
    await ensureCollection(token, definition);
  }
  await ensureRelations(token);
  await ensureUserFields(token);

  console.log('\nSchema pronto.');
}

main().catch((error) => {
  console.error('\nBootstrap fallito:', error.message);
  if (error.data) console.error(JSON.stringify(error.data, null, 2));
  process.exit(1);
});
