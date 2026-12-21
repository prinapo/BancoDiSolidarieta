import { API_URL, STAFF_EMAIL, STAFF_PASSWORD } from './env.js'

function romeTodayISO() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' })
}

function addDaysISO(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function tomorrowRomeISO() {
  return addDaysISO(romeTodayISO(), 1)
}

async function loginStaff(request) {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email: STAFF_EMAIL, password: STAFF_PASSWORD }
  })
  if (response.status() !== 200) {
    throw new Error(`Login staff fixture fallito: ${response.status()}`)
  }
  const payload = await response.json()
  const token = payload?.data?.access_token
  if (!token) throw new Error('access_token mancante nel login staff fixture')
  return token
}

/**
 * Crea un evento "Scarico camion" temporaneo con dati finti per rendere
 * deterministico il test pubblico sugli eventi. Va eliminato nell'afterEach.
 */
export async function createFixtureEvent(request, { date = tomorrowRomeISO(), title = 'Scarico camion' } = {}) {
  const token = await loginStaff(request)
  const headers = { Authorization: `Bearer ${token}` }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const minute = String((Date.now() + attempt * 7) % 50).padStart(2, '0')
    const endMinute = String(Number(minute) + 5).padStart(2, '0')
    const response = await request.post(`${API_URL}/banco-api/staff/events`, {
      headers,
      data: {
        titolo: title,
        tipo: 'scarico_camion',
        data: date,
        ora_inizio: `23:${minute}`,
        ora_fine: `23:${endMinute}`,
        luogo: 'Magazzino del banco',
        descrizione: 'Fixture temporanea E2E con dati finti.'
      }
    })

    if (response.status() === 201) {
      const payload = await response.json()
      return payload.event
    }
    if (response.status() !== 409) {
      throw new Error(`Creazione evento fixture fallita: ${response.status()}`)
    }
  }

  throw new Error('Impossibile creare evento fixture: fascia oraria occupata.')
}

export async function deleteFixtureEvent(request, eventId) {
  if (!eventId) return
  const token = await loginStaff(request)
  const response = await request.delete(`${API_URL}/banco-api/staff/events/${eventId}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  if (![200, 404].includes(response.status())) {
    throw new Error(`Pulizia evento fixture fallita: ${response.status()}`)
  }
}
