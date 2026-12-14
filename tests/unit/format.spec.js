import { describe, expect, it } from 'vitest'
import {
  capitalize,
  formatDate,
  formatDateCalendarTitle,
  formatDateLong,
  formatDateShort,
  formatPercent,
  formatTime,
  formatWeekdays,
  formatDateFull,
  addDaysISO,
  humanizeKey,
  phoneDigits,
  telHref,
  todayISO,
  weekdayCodes,
  weekdayLabel,
  whatsappHref
} from 'src/utils/format'

describe('formattazione date e orari', () => {
  it('estrae l’orario da formati diversi', () => {
    expect(formatTime('09:05')).toBe('09:05')
    expect(formatTime('9:05')).toBe('09:05')
    expect(formatTime('2026-12-08T09:05:00')).toBe('09:05')
    expect(formatTime('2026-12-08 09:05:00')).toBe('09:05')
    expect(formatTime('')).toBe('')
  })

  it('formatta una data breve in italiano', () => {
    expect(formatDateShort('2026-12-08')).toBe('08/12/2026')
    expect(formatDateShort('')).toBe('—')
  })

  it('formatta la data completa con anno', () => {
    expect(formatDateFull('2026-12-08')).toBe('martedì 8 dicembre 2026')
  })

  it('aggiunge giorni a una data ISO', () => {
    expect(addDaysISO('2026-12-04', -1)).toBe('2026-12-03')
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDaysISO('non-data', 1)).toBe('non-data')
  })

  it('genera la data odierna in formato ISO', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('giorni della settimana', () => {
  it('espone i codici in ordine lunedì-domenica', () => {
    expect(weekdayCodes()).toEqual(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'])
    expect(weekdayLabel('MO')).toBe('Lun')
    expect(weekdayLabel('MO', true)).toBe('Lunedì')
  })

  it('formatta solo i giorni selezionati nell’ordine corretto', () => {
    expect(formatWeekdays(['TH', 'TU'])).toBe('Mar, Gio')
    expect(formatWeekdays([])).toBe('Nessun giorno')
    expect(formatWeekdays(null)).toBe('Nessun giorno')
  })
})

describe('percentuali e contatti', () => {
  it('formatta le percentuali con decimali opzionali', () => {
    expect(formatPercent(75)).toBe('75%')
    expect(formatPercent(66.666, 1)).toBe('66.7%')
    expect(formatPercent(null)).toBe('—')
  })

  it('normalizza numeri di telefono e link WhatsApp', () => {
    expect(phoneDigits('+39 333-123 4567')).toBe('393331234567')
    expect(telHref('+39 333 123 4567')).toBe('tel:+393331234567')
    expect(telHref('')).toBe('')
    expect(whatsappHref('393331234567', 'Ciao mondo')).toBe(
      'https://wa.me/393331234567?text=Ciao%20mondo'
    )
    expect(whatsappHref('', 'Ciao')).toBe('')
  })

  it('trasforma le chiavi tecniche in etichette leggibili', () => {
    expect(humanizeKey('assistiti.per_stato')).toBe('Per stato')
    expect(humanizeKey('')).toBe('')
    expect(capitalize('non_venuto')).toBe('Non venuto')
  })
})


describe('formato date italiano', () => {
  it('usa sempre giorno/mese/anno', () => {
    expect(formatDate('2026-12-07')).toBe('07/12/2026')
    expect(formatDateShort('2026-12-07')).toBe('07/12/2026')
    expect(formatDateLong('2026-12-07')).toContain('2026')
    expect(formatDateFull('2026-12-07')).toContain('2026')
    expect(formatDateCalendarTitle('2026-12-15')).toBe('martedì 15 dicembre')
  })
})
