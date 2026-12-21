export const DEFAULT_SLOT_MAX = 3

export function slotMax(slot) {
  const value = Number(slot?.max)
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_SLOT_MAX
}

export function slotBooked(slot) {
  const value = Number(slot?.booked)
  return Number.isFinite(value) && value >= 0 ? value : 0
}

export function isSlotAvailable(slot) {
  if (!slot) return false
  if (slot.available === false) return false
  return slotBooked(slot) < slotMax(slot)
}

export function availableSlotCount(day) {
  if (!Array.isArray(day?.slots)) return 0
  return day.slots.filter(isSlotAvailable).length
}

export function availableSlotLabel(day) {
  const count = availableSlotCount(day)
  if (count === 0) return 'Nessuno slot libero'
  return count === 1 ? '1 slot libero' : `${count} slot liberi`
}

export function formatDateLabel(dateString, { includeYear = true } = {}) {
  if (!dateString) return ''
  const date = new Date(`${dateString}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return dateString

  const label = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(includeYear ? { year: 'numeric' } : {}),
    timeZone: 'Europe/Rome'
  }).format(date)

  return label.charAt(0).toUpperCase() + label.slice(1)
}

export function dayLabel(day, options) {
  return day?.label || formatDateLabel(day?.date, options)
}

/**
 * Titolo del selettore orari: "Ora · lunedì 22 dicembre".
 */
export function slotPickerTitle(day) {
  const label = dayLabel(day, { includeYear: false })
  if (!label) return 'Ora'
  return `Ora · ${label.charAt(0).toLowerCase()}${label.slice(1)}`
}

export function slotRangeLabel(slot) {
  if (!slot) return ''
  return slot.end ? `${slot.time}–${slot.end}` : slot.time
}

export function assistitoLabel(assistito) {
  if (!assistito) return ''
  return String(assistito.nome_referente || '').trim()
}

/**
 * Famiglie di una prenotazione: usa `famiglie` (multi-famiglia) e cade su
 * `assistito` per compatibilità con i record più vecchi.
 */
export function bookingFamiglie(booking) {
  if (!booking) return []
  const famiglie = Array.isArray(booking.famiglie) ? booking.famiglie.filter(Boolean) : []
  if (famiglie.length) return famiglie
  return booking.assistito ? [booking.assistito] : []
}

export function hasAssignedAssistiti(volunteer) {
  return (volunteer?.assistiti || []).length > 0
}

/**
 * Visibilità del blocco Assistiti:
 * - email non riconosciuta: visibile (codice assistito scelto dal volontario);
 * - email riconosciuta con famiglie: visibile con la lista;
 * - email riconosciuta senza famiglie: nascosto, si prosegue a Data/Ora.
 * Durante il primo caricamento senza volontario noto resta nascosto come prima.
 */
export function showAssistitiBlock({ email, loadingSlots = false, volunteer = null } = {}) {
  if (!email) return false
  if (loadingSlots && !volunteer) return false
  if (!volunteer) return true
  return hasAssignedAssistiti(volunteer)
}

export function assistitiInstructions(hasAssignedFamilies) {
  return hasAssignedFamilies
    ? 'Le famiglie sono già selezionate: togli la spunta a quelle che non ritirano. Se non ne resta nessuna, il banco assocerà la famiglia al ritiro.'
    : 'Se non conosci il codice, lascia vuoto: il banco assocerà la famiglia al ritiro.'
}

/**
 * Codici da spuntare di default nella lista famiglie:
 * - se c'è una prenotazione attiva, le sue famiglie;
 * - se la prenotazione esiste ma non ha famiglie, nessuna spunta;
 * - al primo accesso senza prenotazione, tutte le famiglie assegnate.
 */
export function defaultFamilyCodes(assistiti, existingBooking = null) {
  const available = (Array.isArray(assistiti) ? assistiti : [])
    .map((assistito) => assistito?.codice)
    .filter(Boolean)
  if (!available.length) return []

  const availableSet = new Set(available)
  const bookingCodes = bookingFamiglie(existingBooking)
    .map((famiglia) => famiglia?.codice)
    .filter((code) => code && availableSet.has(code))
  if (bookingCodes.length) return [...new Set(bookingCodes)]
  if (existingBooking) return []
  return available
}

/**
 * Suggerisce al massimo lo slot libero immediatamente precedente e quello
 * immediatamente successivo all'interno dello stesso giorno.
 */
export function adjacentAvailableSlots(slots, slot) {
  if (!Array.isArray(slots) || !slot) return []

  const ordered = [...slots].sort((a, b) =>
    String(a?.time || '').localeCompare(String(b?.time || ''))
  )
  const index = ordered.findIndex((item) => item.time === slot.time)
  if (index === -1) return []

  const previous = ordered
    .slice(0, index)
    .reverse()
    .find((item) => isSlotAvailable(item))
  const next = ordered.slice(index + 1).find((item) => isSlotAvailable(item))

  return [
    previous ? { ...previous, position: 'previous' } : null,
    next ? { ...next, position: 'next' } : null
  ].filter(Boolean)
}

export function isSameBooking(booking, date, time) {
  return Boolean(booking && booking.date === date && booking.time === time)
}

/**
 * Primo giorno della finestra di prenotazione con almeno uno slot libero.
 * Restituisce '' quando non c'è nulla di prenotabile.
 */
export function firstAvailableDate(days) {
  if (!Array.isArray(days)) return ''
  const day = days.find((item) =>
    (item?.slots || []).some((slot) => isSlotAvailable(slot))
  )
  return day?.date || ''
}
