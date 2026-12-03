import api from 'src/services/api'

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
