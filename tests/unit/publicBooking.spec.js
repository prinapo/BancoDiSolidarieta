import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SLOT_MAX,
  adjacentAvailableSlots,
  assistitiInstructions,
  assistitoLabel,
  availableSlotCount,
  availableSlotLabel,
  bookingFamiglie,
  dayLabel,
  defaultFamilyCodes,
  firstAvailableDate,
  formatDateLabel,
  hasAssignedAssistiti,
  isSameBooking,
  isSlotAvailable,
  showAssistitiBlock,
  slotBooked,
  slotMax,
  slotPickerTitle,
  slotRangeLabel
} from 'src/components/Public/publicBookingUtils'

const slot = (time, booked = 0, max = 3, available = true) => ({
  time,
  end: time,
  booked,
  max,
  available
})

describe('capienza degli slot', () => {
  it('usa il massimo di default quando il dato non è valido', () => {
    expect(DEFAULT_SLOT_MAX).toBe(3)
    expect(slotMax({ max: 0 })).toBe(3)
    expect(slotMax({ max: 'x' })).toBe(3)
    expect(slotMax({ max: 5 })).toBe(5)
  })

  it('normalizza i posti occupati', () => {
    expect(slotBooked({ booked: 2 })).toBe(2)
    expect(slotBooked({ booked: -1 })).toBe(0)
    expect(slotBooked(null)).toBe(0)
  })

  it('considera disponibile uno slot solo se c’è capienza', () => {
    expect(isSlotAvailable(slot('09:00', 2))).toBe(true)
    expect(isSlotAvailable(slot('09:05', 3))).toBe(false)
    expect(isSlotAvailable(slot('09:10', 0, 3, false))).toBe(false)
    expect(isSlotAvailable(null)).toBe(false)
  })

  it('conta e descrive gli slot liberi di un giorno', () => {
    const day = {
      date: '2026-12-08',
      slots: [slot('09:00', 0), slot('09:05', 3), slot('09:10', 1)]
    }

    expect(availableSlotCount(day)).toBe(2)
    expect(availableSlotLabel(day)).toBe('2 slot liberi')
    expect(availableSlotLabel({ slots: [slot('09:00', 0)] })).toBe('1 slot libero')
    expect(availableSlotLabel({ slots: [slot('09:00', 3)] })).toBe('Nessuno slot libero')
    expect(availableSlotCount(null)).toBe(0)
  })
})

describe('etichette pubbliche', () => {
  it('formatta le date in italiano', () => {
    expect(formatDateLabel('2026-12-08')).toBe('Martedì 8 dicembre 2026')
    expect(formatDateLabel('non-una-data')).toBe('non-una-data')
    expect(formatDateLabel('')).toBe('')
  })

  it('preferisce la label fornita dal backend', () => {
    expect(dayLabel({ date: '2026-12-08', label: 'Martedì 8 dicembre' })).toBe(
      'Martedì 8 dicembre'
    )
    expect(dayLabel({ date: '2026-12-09' })).toBe('Mercoledì 9 dicembre 2026')
    expect(dayLabel(null)).toBe('')
  })

  it('compone il titolo Ora con la data del giorno', () => {
    expect(
      slotPickerTitle({ date: '2026-12-22', label: 'Lunedì 22 dicembre' })
    ).toBe('Ora · lunedì 22 dicembre')
    expect(slotPickerTitle({ date: '2026-12-09' })).toBe(
      'Ora · mercoledì 9 dicembre'
    )
    expect(formatDateLabel('2026-12-09')).toBe('Mercoledì 9 dicembre 2026')
    expect(slotPickerTitle(null)).toBe('Ora')
    expect(slotPickerTitle({ label: '' })).toBe('Ora')
  })

  it('mostra l’intervallo dello slot e l’assistito', () => {
    expect(slotRangeLabel({ time: '09:00', end: '09:05' })).toBe('09:00–09:05')
    expect(slotRangeLabel({ time: '09:00' })).toBe('09:00')
    expect(slotRangeLabel(null)).toBe('')

    expect(
      assistitoLabel({ codice: 'FAM-001', nome_referente: 'Famiglia Rossi' })
    ).toBe('Famiglia Rossi')
    expect(assistitoLabel({ codice: 'FAM-002' })).toBe('')
    expect(assistitoLabel({ nome_referente: '  Mario Verdi  ' })).toBe('Mario Verdi')
    expect(assistitoLabel(null)).toBe('')
  })

  it('elenca tutte le famiglie di una prenotazione senza il codice visibile', () => {
    const booking = {
      assistito: { codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
      famiglie: [
        { codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
        { codice: 'FAM-006', nome_referente: 'Famiglia Ferrari' }
      ]
    }
    expect(bookingFamiglie(booking).map(assistitoLabel)).toEqual([
      'Famiglia Rossi',
      'Famiglia Ferrari'
    ])
    expect(bookingFamiglie({ assistito: booking.assistito })).toHaveLength(1)
    expect(bookingFamiglie(null)).toEqual([])
  })

  it('preseleziona tutte le famiglie assegnate o quelle della prenotazione attiva', () => {
    const assistiti = [
      { codice: 'FAM-001', nome_referente: 'Famiglia Rossi' },
      { codice: 'FAM-006', nome_referente: 'Famiglia Ferrari' }
    ]

    expect(defaultFamilyCodes(assistiti, null)).toEqual(['FAM-001', 'FAM-006'])
    expect(
      defaultFamilyCodes(assistiti, {
        famiglie: [{ codice: 'FAM-006', nome_referente: 'Famiglia Ferrari' }]
      })
    ).toEqual(['FAM-006'])
    expect(defaultFamilyCodes(assistiti, { famiglie: [] })).toEqual([])
    expect(defaultFamilyCodes([], null)).toEqual([])
  })
})

describe('blocco Assistiti', () => {
  const recognizedWithFamilies = {
    assistiti: [{ codice: 'FAM-001', nome_referente: 'Famiglia Rossi' }]
  }
  const recognizedWithoutFamilies = { assistiti: [] }

  it('riconosce un volontario con famiglie assegnate', () => {
    expect(hasAssignedAssistiti(recognizedWithFamilies)).toBe(true)
    expect(hasAssignedAssistiti(recognizedWithoutFamilies)).toBe(false)
    expect(hasAssignedAssistiti(null)).toBe(false)
    expect(hasAssignedAssistiti({})).toBe(false)
  })

  it('mostra il blocco per volontario con famiglie, senza famiglie e non riconosciuto', () => {
    expect(
      showAssistitiBlock({
        email: 'mario@example.org',
        loadingSlots: false,
        volunteer: recognizedWithFamilies
      })
    ).toBe(true)
    expect(
      showAssistitiBlock({
        email: 'chiara@example.org',
        loadingSlots: false,
        volunteer: recognizedWithoutFamilies
      })
    ).toBe(false)
    expect(
      showAssistitiBlock({
        email: 'nuova@example.org',
        loadingSlots: false,
        volunteer: null
      })
    ).toBe(true)
  })

  it('nasconde il blocco senza email o durante il caricamento iniziale senza volontario', () => {
    expect(showAssistitiBlock({ email: '', volunteer: recognizedWithFamilies })).toBe(false)
    expect(showAssistitiBlock({ email: 'nuova@example.org', loadingSlots: true })).toBe(false)
    expect(
      showAssistitiBlock({
        email: 'mario@example.org',
        loadingSlots: true,
        volunteer: recognizedWithFamilies
      })
    ).toBe(true)
  })

  it('fornisce le istruzioni per famiglie assegnate e per codice assistito', () => {
    expect(assistitiInstructions(true)).toContain('togli la spunta')
    expect(assistitiInstructions(true)).toContain('Se non ne resta nessuna')
    expect(assistitiInstructions(false)).toContain('Se non conosci il codice')
    expect(assistitiInstructions(false)).toContain('lascia vuoto')
  })
})

describe('primo giorno prenotabile', () => {
  it('sceglie il primo giorno con almeno uno slot libero', () => {
    const days = [
      { date: '2026-12-14', slots: [slot('09:00', 3)] },
      { date: '2026-12-15', slots: [slot('09:05', 3), slot('09:10', 0)] },
      { date: '2026-12-16', slots: [slot('09:15', 0)] }
    ]
    expect(firstAvailableDate(days)).toBe('2026-12-15')
  })

  it('restituisce stringa vuota senza giorni o senza slot liberi', () => {
    expect(firstAvailableDate([])).toBe('')
    expect(firstAvailableDate(null)).toBe('')
    expect(firstAvailableDate([{ date: '2026-12-14', slots: [slot('09:00', 3)] }])).toBe('')
  })
})

describe('suggerimenti e prenotazione corrente', () => {
  const slots = [
    slot('09:00', 3),
    slot('09:05', 0),
    slot('09:10', 3),
    slot('09:15', 1),
    slot('09:20', 3)
  ]

  it('suggerisce lo slot libero precedente e quello successivo', () => {
    const suggestions = adjacentAvailableSlots(slots, slots[2])
    expect(suggestions.map((item) => [item.time, item.position])).toEqual([
      ['09:05', 'previous'],
      ['09:15', 'next']
    ])
  })

  it('non restituisce suggerimenti per uno slot sconosciuto o dati invalidi', () => {
    expect(adjacentAvailableSlots(slots, slot('10:00'))).toEqual([])
    expect(adjacentAvailableSlots(null, slots[0])).toEqual([])
    expect(adjacentAvailableSlots(slots, null)).toEqual([])
  })

  it('riconosce la prenotazione corrente per data e ora', () => {
    const booking = { date: '2026-12-08', time: '09:00' }
    expect(isSameBooking(booking, '2026-12-08', '09:00')).toBe(true)
    expect(isSameBooking(booking, '2026-12-08', '09:05')).toBe(false)
    expect(isSameBooking(null, '2026-12-08', '09:00')).toBe(false)
  })
})
