#!/usr/bin/env node
/**
 * Migrazione idempotente per il flusso "prenotazione senza famiglia".
 *
 * - rende nullable prenotazioni.assistito e consegne.assistito;
 * - aggiunge consegne.ritirato_da e consegne.delegato;
 * - aggiunge lo stato prenotazioni "da_associare".
 *
 * Uso:
 *   DIRECTUS_URL=https://api-dev.bdsgp2.org node scripts/migrate-booking-flow.mjs
 */

import { login, request } from './lib/directus.mjs'

const token = await login()

async function patchField(collection, field, body) {
  try {
    await request(`/fields/${collection}/${field}`, { method: 'PATCH', token, body })
    console.log(`✓ ${collection}.${field} aggiornato`)
  } catch (error) {
    console.error(`! ${collection}.${field}: ${error.message}`)
    throw error
  }
}

async function ensureField(collection, body) {
  try {
    await request(`/fields/${collection}`, { method: 'POST', token, body })
    console.log(`+ ${collection}.${body.field}`)
  } catch (error) {
    if (error.status === 400 || error.status === 409) {
      console.log(`= ${collection}.${body.field} già presente`)
      return
    }
    throw error
  }
}

await patchField('prenotazioni', 'assistito', {
  field: 'assistito',
  type: 'uuid',
  meta: {
    interface: 'select-dropdown-m2o',
    special: ['m2o'],
    display: 'related-values',
    options: { template: '{{nome_referente}} ({{codice}})' },
    note: 'Può essere nullo se la famiglia non è nota alla prenotazione',
    required: false,
  },
  schema: { is_nullable: true },
})

await patchField('consegne', 'assistito', {
  field: 'assistito',
  type: 'uuid',
  meta: {
    interface: 'select-dropdown-m2o',
    special: ['m2o'],
    display: 'related-values',
    options: { template: '{{nome_referente}} ({{codice}})' },
    note: 'Può essere nullo se la famiglia non è stata associata',
    required: false,
  },
  schema: { is_nullable: true },
})

await ensureField('consegne', {
  field: 'ritirato_da',
  type: 'string',
  meta: {
    interface: 'input',
    note: 'Persona che ha fisicamente ritirato il pacco',
    width: 'half',
  },
  schema: { max_length: 255, is_nullable: true },
})

await ensureField('consegne', {
  field: 'delegato',
  type: 'boolean',
  meta: { interface: 'boolean', note: 'Il ritiro è stato fatto da un delegato', width: 'half' },
  schema: { default_value: false, is_nullable: false },
})

await patchField('prenotazioni', 'stato', {
  field: 'stato',
  type: 'string',
  meta: {
    interface: 'select-dropdown',
    options: {
      choices: [
        { text: 'Attiva', value: 'attiva' },
        { text: 'Da associare', value: 'da_associare' },
        { text: 'Annullata', value: 'annullata' },
        { text: 'Ritirata', value: 'ritirata' },
        { text: 'Non ritirata', value: 'non_ritirata' },
      ],
    },
  },
  schema: { max_length: 20, is_nullable: false, default_value: 'attiva' },
})

console.log('\nMigrazione completata.')
