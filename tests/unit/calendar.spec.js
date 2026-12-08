import { describe, expect, it } from 'vitest'
import { monthStart, monthEnd, weekdayNumber, openingDates } from 'src/utils/calendar'

describe('griglia calendario', () => {
  it('calcola inizio e fine mese', () => {
    expect(monthStart('2026-12-05')).toBe('2026-12-01')
    expect(monthEnd('2026-12-05')).toBe('2026-12-31')
    expect(monthEnd('2026-02-10')).toBe('2026-02-28')
  })

  it('converte il giorno della settimana in 1-7', () => {
    expect(weekdayNumber('2026-12-07')).toBe(1)
    expect(weekdayNumber('2026-12-13')).toBe(7)
  })

  it('genera le date di apertura rispettando intervallo e validità', () => {
    const aperture = {
      validFrom: '2026-12-01',
      validTo: '2026-12-31',
      days: ['TU'],
      interval: 2
    }
    expect(openingDates(aperture, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-01',
      '2026-12-15',
      '2026-12-29'
    ])
  })

  it('non genera date fuori validità', () => {
    const aperture = { validFrom: '2026-12-10', validTo: '2026-12-20', days: ['TU'], interval: 1 }
    expect(openingDates(aperture, '2026-12-01', '2026-12-31')).toEqual(['2026-12-15'])
  })
})
