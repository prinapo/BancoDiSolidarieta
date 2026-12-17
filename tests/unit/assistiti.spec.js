import { describe, expect, it } from 'vitest'
import {
  assistitoToForm,
  buildAssistitoPayload,
  filterAssistiti,
  validateAssistitoPayload
} from 'src/utils/assistiti'

const assistiti = [
  { id: '1', referente: 'Rossi Maria', stato: 'attivo', codice: 'A1', indirizzo: 'Via Roma' },
  { id: '2', referente: 'Bianchi Luca', stato: 'sospeso', codice: 'B2', telefono: '333111' },
  { id: '3', referente: 'Verdi Anna', stato: 'terminato', codice: 'C3' }
]

describe('filtro assistiti', () => {
  it('mostra solo gli attivi per default', () => {
    expect(filterAssistiti(assistiti).map((item) => item.id)).toEqual(['1'])
  })

  it('mostra tutti quando il filtro attivi è disattivato', () => {
    expect(filterAssistiti(assistiti, { onlyActive: false }).map((item) => item.id)).toEqual([
      '1',
      '2',
      '3'
    ])
  })

  it('filtra per stato quando il filtro attivi è disattivato', () => {
    expect(
      filterAssistiti(assistiti, { onlyActive: false, status: 'sospeso' }).map(
        (item) => item.id
      )
    ).toEqual(['2'])
  })

  it('cerca anche in indirizzo, telefono e codice fiscale', () => {
    expect(filterAssistiti(assistiti, { onlyActive: false, search: 'roma' })).toHaveLength(1)
    expect(filterAssistiti(assistiti, { onlyActive: false, search: '333' })).toHaveLength(1)
    expect(
      filterAssistiti(
        [{ id: '4', stato: 'attivo', codiceFiscale: 'RSSMRA80A01H501U' }],
        { search: 'h501u' }
      )
    ).toHaveLength(1)
  })
})

describe('payload modifica assistito', () => {
  it('normalizza i valori e i campi vuoti', () => {
    const payload = buildAssistitoPayload({
      nome_referente: '  Rossi   Maria ',
      tipo: 'famiglia',
      stato: 'attivo',
      indirizzo: ' ',
      codice_fiscale: ' rssmra80a01h501u ',
      data_nascita: '',
      note: '  nota  '
    })
    expect(payload).toMatchObject({
      nome_referente: 'Rossi Maria',
      indirizzo: null,
      codice_fiscale: 'RSSMRA80A01H501U',
      data_nascita: null,
      note: 'nota'
    })
  })

  it('include il codice e lo richiede solo in creazione', () => {
    const payload = buildAssistitoPayload({
      codice: ' 250999 ',
      nome_referente: 'Nuova Famiglia',
      tipo: 'famiglia',
      stato: 'attivo'
    })
    expect(payload.codice).toBe('250999')
    expect(validateAssistitoPayload(payload)).toBe('')
    expect(validateAssistitoPayload(payload, { requireCode: true })).toBe('')
    expect(
      validateAssistitoPayload(
        buildAssistitoPayload({ nome_referente: 'Senza Codice', tipo: 'famiglia', stato: 'attivo' }),
        { requireCode: true }
      )
    ).toMatch(/codice/i)
  })

  it('valida nome, stato e data', () => {
    expect(validateAssistitoPayload(buildAssistitoPayload({ nome_referente: '' }))).toMatch(
      /nome/i
    )
    expect(
      validateAssistitoPayload(
        buildAssistitoPayload({ nome_referente: 'Rossi', stato: 'strano' })
      )
    ).toMatch(/stato/i)
    expect(
      validateAssistitoPayload(
        buildAssistitoPayload({ nome_referente: 'Rossi', data_nascita: '01/01/1980' })
      )
    ).toMatch(/data/i)
  })

  it('compila il form dalla scheda assistito', () => {
    const form = assistitoToForm({
      referente: 'Rossi Maria',
      tipo: 'singolo',
      stato: 'sospeso',
      codiceFiscale: 'rssmra80a01h501u',
      dataNascita: '1980-01-01'
    })
    expect(form).toMatchObject({
      nome_referente: 'Rossi Maria',
      tipo: 'singolo',
      stato: 'sospeso',
      codice_fiscale: 'RSSMRA80A01H501U',
      data_nascita: '1980-01-01'
    })
  })
})
