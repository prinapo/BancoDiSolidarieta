import { describe, expect, it } from 'vitest'
import {
  buildAperturaPayload,
  buildEccezionePayload,
  buildRRule,
  normalizeAssistiti,
  normalizeCalendar,
  normalizeDistribution,
  normalizeOverview,
  normalizeStats,
  parseRRule,
  statusInfo
} from 'src/utils/staff'

describe('gestione ricorrenze', () => {
  it('costruisce una RRULE settimanale ordinata', () => {
    expect(buildRRule(['TH', 'TU'], 2)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH')
    expect(buildRRule([], 1)).toBe('')
  })

  it('legge giorni e intervallo da una RRULE', () => {
    const parsed = parseRRule('FREQ=WEEKLY;INTERVAL=3;BYDAY=MO,WE')
    expect(parsed.days).toEqual(['MO', 'WE'])
    expect(parsed.interval).toBe(3)
  })
})

describe('normalizzazione dati staff', () => {
  it('normalizza la panoramica anche se racchiusa in data', () => {
    const overview = normalizeOverview({
      data: {
        assistiti_attivi: 12,
        prenotazioni_oggi: 8,
        prossimo_turno: { date: '2026-12-09', booked: 8, max: 54 },
        da_ricontattare: 2
      }
    })
    expect(overview.assistitiAttivi).toBe(12)
    expect(overview.prossimoTurno).toEqual({ date: '2026-12-09', booked: 8, max: 54 })
  })

  it('normalizza le prenotazioni della distribuzione', () => {
    const distribution = normalizeDistribution({
      date: '2026-12-09',
      bookings: [
        {
          id: 'b1',
          time: '09:00',
          assistito: { id: 'a1', codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
          volontario: { email: 'mario@example.org' },
          stato: 'attiva'
        },
        {
          id: 'b2',
          slot_inizio: '2026-12-09T09:05:00',
          assistito: { id: 'a2', codice: 'FAM-002' },
          esito: 'consegnato'
        }
      ]
    })

    expect(distribution.bookings[0].outcome).toBe('attesa')
    expect(distribution.bookings[1].time).toBe('09:05')
    expect(distribution.bookings[1].outcome).toBe('consegnato')
  })

  it('normalizza assistiti e calendario', () => {
    const assistiti = normalizeAssistiti({
      assistiti: [{ id: 'a1', codice_esterno: 'FAM-001', denominazione: 'Famiglia Rossi' }]
    })
    expect(assistiti[0].codice).toBe('FAM-001')
    expect(assistiti[0].referente).toBe('Famiglia Rossi')

    const calendar = normalizeCalendar({
      aperture: [
        {
          id: 'c1',
          nome: 'Apertura',
          rrule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH',
          ora_inizio: '09:00',
          ora_fine: '12:30',
          duration_min: 5,
          max_per_slot: 3
        }
      ],
      eccezioni: [
        { id: 'e1', calendario: 'c1', occurrence_date: '2026-12-10', tipo: 'cancellata' }
      ]
    })
    expect(calendar.aperture[0].days).toEqual(['TU', 'TH'])
    expect(calendar.aperture[0].interval).toBe(2)
    expect(calendar.eccezioni[0].tipo).toBe('cancellata')
  })

  it('calcola i contatori delle statistiche e le percentuali', () => {
    const stats = normalizeStats({
      assistiti: { attivi: 8, sospesi: 2, terminati: 10 },
      consegnati: 15,
      non_venuti: 5
    })
    expect(stats.assistiti.total).toBe(20)
    expect(stats.assistiti.items.find((item) => item.label === 'Attivi').percent).toBe(40)
    expect(stats.esiti.total).toBe(20)
    expect(stats.esiti.items.find((item) => item.label === 'Consegnati').percent).toBe(75)
  })

  it('mappa gli stati in etichette italiane', () => {
    expect(statusInfo('assistito', 'attivo').label).toBe('Attivo')
    expect(statusInfo('booking', 'non_venuto').outcome).toBe('non_venuto')
  })
})

describe('payload per Directus', () => {
  it('costruisce il payload di una regola di apertura', () => {
    const payload = buildAperturaPayload({
      nome: 'Apertura',
      days: ['TU', 'TH'],
      interval: 2,
      validFrom: '2026-12-01',
      validTo: '',
      oraInizio: '09:00',
      oraFine: '12:30',
      slot: 5,
      maxPerSlot: 3
    })
    expect(payload.giorni_settimana).toBe('2,4')
    expect(payload.intervallo_settimane).toBe(2)
    expect(payload.data_inizio).toBe('2026-12-01')
    expect(payload.data_fine).toBeNull()
    expect(payload.slot_minuti).toBe(5)
  })

  it('costruisce il payload di una eccezione spostata', () => {
    const payload = buildEccezionePayload({
      aperturaId: 'c1',
      date: '2026-12-10',
      tipo: 'spostata',
      newStart: '10:00',
      newEnd: '11:00',
      note: 'Spostata per festività'
    })
    expect(payload.calendario).toBe('c1')
    expect(payload.data_originale).toBe('2026-12-10')
    expect(payload.nuova_ora_inizio).toBe('10:00')
    expect(payload.nuova_ora_fine).toBe('11:00')
  })
})
