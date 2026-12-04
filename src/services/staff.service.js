import api from 'src/services/api'

const STAFF_BASE = '/banco-api/staff'

function get(url, config) {
  return api.get(url, config).then((response) => response.data)
}

function post(url, payload) {
  return api.post(url, payload).then((response) => response.data)
}

export function getOverview() {
  return get(`${STAFF_BASE}/overview`)
}

export function getDistribution(date) {
  return get(`${STAFF_BASE}/distribution`, { params: { date } })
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

export function getCalendar() {
  return get(`${STAFF_BASE}/calendar`)
}

export function getStats() {
  return get(`${STAFF_BASE}/stats`)
}

export function createApertura(payload) {
  return post('/items/calendario_aperture', payload)
}

export function createEccezione(payload) {
  return post('/items/eccezioni_calendario', payload)
}

export function getPrenotazioniAssistito(assistitoId) {
  return get('/items/prenotazioni', {
    params: {
      'filter[assistito][_eq]': assistitoId,
      fields: 'id,slot_inizio,slot_fine,stato,canale,turno.id,turno.data',
      sort: '-slot_inizio',
      limit: 30
    }
  })
}

export function getConsegneAssistito(assistitoId) {
  return get('/items/consegne', {
    params: {
      'filter[assistito][_eq]': assistitoId,
      fields: 'id,esito,motivo,timestamp,turno.id,turno.data',
      sort: '-timestamp',
      limit: 30
    }
  })
}
