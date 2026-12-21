import api from 'src/services/api'

/**
 * Informazioni pubbliche del banco (nome e luogo di ritiro).
 * Non richiede autenticazione.
 */
export function getPublicInfo() {
  return api.get('/banco-api/public/info')
}

/**
 * Slot pubblici del link unico del banco.
 * L'email è facoltativa: serve al backend per restituire volontario e
 * prenotazione attiva, ma il calendario può essere letto anche senza.
 */
export function getPublicSlots(email) {
  const params = email ? { email } : undefined
  return api.get('/banco-api/public/slots', { params })
}

export function createPublicBooking(payload) {
  return api.post('/banco-api/public/bookings', payload)
}

export function cancelPublicBooking(payload) {
  return api.post('/banco-api/public/bookings/cancel', payload)
}

export function getPublicEvents(email) {
  const params = email ? { email } : undefined
  return api.get('/banco-api/public/events', { params })
}

export function signupPublicEvent(eventId, payload) {
  return api.post(`/banco-api/public/events/${eventId}/signup`, payload)
}

export function cancelPublicEvent(eventId, payload) {
  return api.post(`/banco-api/public/events/${eventId}/cancel`, payload)
}

export function getPublicCalendar(month, email) {
  const params = { month }
  if (email) params.email = email
  return api.get('/banco-api/public/calendar', { params })
}
