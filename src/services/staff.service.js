import api from 'src/services/api'

const STAFF_BASE = '/banco-api/staff'

function get(url, config) {
  return api.get(url, config).then((response) => response.data)
}

function post(url, payload) {
  return api.post(url, payload).then((response) => response.data)
}

function patch(url, payload) {
  return api.patch(url, payload).then((response) => response.data)
}

function del(url) {
  return api.delete(url).then((response) => response.data)
}

function searchConfig(search) {
  const term = String(search || '').trim()
  return term ? { params: { search: term } } : undefined
}

export function getMe() {
  return get(`${STAFF_BASE}/me`)
}

export function changePassword(currentPassword, newPassword) {
  return post(`${STAFF_BASE}/me/password`, {
    current_password: currentPassword,
    new_password: newPassword
  })
}

export function resetUserPassword(id, password) {
  return post(`${STAFF_BASE}/users/${encodeURIComponent(id)}/temp-password`, { password })
}

export function getOverview() {
  return get(`${STAFF_BASE}/overview`)
}

export function getDistribution(date) {
  return get(`${STAFF_BASE}/distribution`, { params: { date } })
}

export function createWalkin(payload) {
  return post(`${STAFF_BASE}/walkin`, payload)
}

export function sendCheckinUndo({ bookingId, assistitoId = null }) {
  return post(`${STAFF_BASE}/checkin/undo`, {
    booking_id: bookingId,
    assistito_id: assistitoId || null
  })
}

export function associateBookingFamily(bookingId, assistitoIds) {
  const ids = Array.isArray(assistitoIds) ? assistitoIds : [assistitoIds]
  return post(`${STAFF_BASE}/bookings/${encodeURIComponent(bookingId)}/associate`, {
    assistito_ids: ids
  })
}

export function sendCheckin({ bookingId, esito, motivo, assistitoId, ritiratoDa, delegato }) {
  return post(`${STAFF_BASE}/checkin`, {
    booking_id: bookingId,
    esito,
    motivo: motivo || null,
    assistito_id: assistitoId || null,
    ritirato_da: ritiratoDa || null,
    delegato: Boolean(delegato)
  })
}

export function getAssistiti() {
  return get(`${STAFF_BASE}/assistiti`)
}

export function createAssistito(payload) {
  return post(`${STAFF_BASE}/assistiti`, payload)
}

export function updateAssistito(id, payload) {
  return patch(`${STAFF_BASE}/assistiti/${encodeURIComponent(id)}`, payload)
}

export function deleteAssistito(id) {
  return del(`${STAFF_BASE}/assistiti/${encodeURIComponent(id)}`)
}

export function getAssistitoHistory(assistitoId) {
  return get(`${STAFF_BASE}/assistiti/${encodeURIComponent(assistitoId)}/history`)
}

export function getCalendar() {
  return get(`${STAFF_BASE}/calendar`)
}

export function getStats() {
  return get(`${STAFF_BASE}/stats`)
}

export function createApertura(payload) {
  return post(`${STAFF_BASE}/calendar/aperture`, payload)
}

export function updateApertura(id, payload) {
  return patch(`${STAFF_BASE}/calendar/aperture/${encodeURIComponent(id)}`, payload)
}

export function createEccezione(payload) {
  return post(`${STAFF_BASE}/calendar/exceptions`, payload)
}

export function updateEccezione(id, payload) {
  return patch(`${STAFF_BASE}/calendar/exceptions/${encodeURIComponent(id)}`, payload)
}

export function deleteEccezione(id) {
  return del(`${STAFF_BASE}/calendar/exceptions/${encodeURIComponent(id)}`)
}

export function getVolunteers(search = '') {
  return get(`${STAFF_BASE}/volunteers`, searchConfig(search))
}

export function createVolunteer(payload) {
  return post(`${STAFF_BASE}/volunteers`, payload)
}

export function updateVolunteer(id, payload) {
  return patch(`${STAFF_BASE}/volunteers/${encodeURIComponent(id)}`, payload)
}

export function unlinkVolunteerAccount(id) {
  return post(`${STAFF_BASE}/volunteers/${encodeURIComponent(id)}/unlink-account`, {})
}

export function deleteVolunteer(id) {
  return del(`${STAFF_BASE}/volunteers/${encodeURIComponent(id)}`)
}

export function getAssignments(search = '') {
  return get(`${STAFF_BASE}/assignments`, searchConfig(search))
}

export function createAssignment(payload) {
  return post(`${STAFF_BASE}/assignments`, payload)
}

export function deleteAssignment(id) {
  return del(`${STAFF_BASE}/assignments/${encodeURIComponent(id)}`)
}

export function getUsers(search = '') {
  return get(`${STAFF_BASE}/users`, searchConfig(search))
}

export function createUser(payload) {
  return post(`${STAFF_BASE}/users`, payload)
}

export function updateUserLevel(id, level) {
  return patch(`${STAFF_BASE}/users/${encodeURIComponent(id)}/level`, { level })
}

export function getEvents() {
  return get(`${STAFF_BASE}/events`)
}

export function createEvent(payload) {
  return post(`${STAFF_BASE}/events`, payload)
}

export function updateEvent(id, payload) {
  return patch(`${STAFF_BASE}/events/${encodeURIComponent(id)}`, payload)
}

export function deleteEvent(id) {
  return del(`${STAFF_BASE}/events/${encodeURIComponent(id)}`)
}

export function cancelBooking(id, message = '') {
  return post(`${STAFF_BASE}/bookings/${encodeURIComponent(id)}/cancel`, { message })
}

export function sendBookingMessage(id, message) {
  return post(`${STAFF_BASE}/bookings/${encodeURIComponent(id)}/message`, { message })
}

export function removeEventSignup(eventId, signupId) {
  return del(
    `${STAFF_BASE}/events/${encodeURIComponent(eventId)}/signups/${encodeURIComponent(signupId)}`
  )
}

export function getSettings() {
  return get(`${STAFF_BASE}/settings`)
}

export function saveSettings(payload) {
  return patch(`${STAFF_BASE}/settings`, payload)
}

export function sendTestEmail(payload) {
  return post(`${STAFF_BASE}/email/test`, payload)
}

export function sendEventMessage(eventId, message) {
  return post(`${STAFF_BASE}/events/${encodeURIComponent(eventId)}/message`, { message })
}
