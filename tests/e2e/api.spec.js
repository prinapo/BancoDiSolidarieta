import { expect, test } from '@playwright/test'
import {
  API_URL,
  hasStaffCredentials,
  STAFF_EMAIL,
  STAFF_PASSWORD
} from './support/env.js'

const API = API_URL

// Email fisse per i test API: evitano di creare un volontario nuovo a ogni
// esecuzione. Il test pubblico usa invece un'email nuova per coprire il caso
// "email non censita".
const CREATE_EMAIL = 'e2e.api.booking@example.org'
const CHECKIN_EMAIL = 'e2e.api.checkin@example.org'

let pendingCleanup = null

function uniqueEmail(label) {
  return `e2e.${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
}

function isoDatePlusDays(days) {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

function firstAvailableSlot(payload) {
  for (const day of payload.days || []) {
    const slot = (day.slots || []).find((entry) => entry.available)
    if (slot) return { date: day.date, time: slot.time }
  }
  return null
}

async function loginStaff(request) {
  const response = await request.post(`${API}/auth/login`, {
    data: { email: STAFF_EMAIL, password: STAFF_PASSWORD }
  })
  expect(response.status()).toBe(200)

  const payload = await response.json()
  const token = payload?.data?.access_token
  expect(token, 'access_token mancante nella risposta di login').toBeTruthy()
  return token
}

test.describe('API banco-api', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test API staff.'
  )

  test.afterEach(async ({ request }) => {
    if (!pendingCleanup) return
    const { email, bookingId } = pendingCleanup
    pendingCleanup = null
    await request.post(`${API}/banco-api/public/bookings/cancel`, {
      data: { email, booking_id: bookingId }
    })
  })

  test('login staff restituisce un token utilizzabile', async ({ request }) => {
    const token = await loginStaff(request)

    const overview = await request.get(`${API}/banco-api/staff/overview`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    expect(overview.status()).toBe(200)

    const payload = await overview.json()
    expect(typeof payload.assistiti_attivi).toBe('number')
    expect(payload).toHaveProperty('prossimo_turno')
  })

  test('endpoint staff senza token risponde 401', async ({ request }) => {
    const response = await request.get(`${API}/banco-api/staff/overview`)
    expect(response.status()).toBe(401)
  })

  test('GET slots espone giorni e slot coerenti', async ({ request }) => {
    const email = uniqueEmail('slots')
    const response = await request.get(
      `${API}/banco-api/public/slots?email=${encodeURIComponent(email)}`
    )
    expect(response.status()).toBe(200)

    const payload = await response.json()
    expect(Array.isArray(payload.days)).toBeTruthy()
    expect(payload.days.length).toBeGreaterThan(0)
    expect(payload.volunteer).toBeNull()
    expect(payload.existing_booking).toBeNull()

    const day = payload.days[0]
    expect(day.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(typeof day.label).toBe('string')
    expect(day.slots.length).toBeGreaterThan(0)

    for (const slot of day.slots) {
      expect(slot.time).toMatch(/^\d{2}:\d{2}$/)
      expect(slot.end).toMatch(/^\d{2}:\d{2}$/)
      expect(slot.max).toBeGreaterThan(0)
      expect(slot.booked).toBeGreaterThanOrEqual(0)
      expect(typeof slot.available).toBe('boolean')
      if (slot.booked >= slot.max) expect(slot.available).toBe(false)
    }
  })

  test('GET slots riconosce un volontario censito', async ({ request }) => {
    const response = await request.get(
      `${API}/banco-api/public/slots?email=${encodeURIComponent('mario.rossi@example.org')}`
    )
    expect(response.status()).toBe(200)

    const payload = await response.json()
    expect(payload.volunteer).not.toBeNull()
    expect(payload.volunteer.email).toBe('mario.rossi@example.org')
    expect(payload.volunteer.assistiti.map((item) => item.codice)).toContain('FAM-001')
  })

  test('POST booking crea la prenotazione e il cancel la rimuove', async ({ request }) => {
    const slotsResponse = await request.get(`${API}/banco-api/public/slots`)
    expect(slotsResponse.status()).toBe(200)
    const slots = await slotsResponse.json()

    const target = firstAvailableSlot(slots)
    expect(target, 'nessuno slot disponibile per il test').not.toBeNull()

    const email = CREATE_EMAIL

    const createResponse = await request.post(`${API}/banco-api/public/bookings`, {
      data: {
        email,
        codice_assistito: 'FAM-010',
        date: target.date,
        time: target.time
      }
    })

    // 201 = nuova prenotazione, 200 = sostituzione di una prenotazione attiva.
    expect([200, 201]).toContain(createResponse.status())
    const created = await createResponse.json()
    expect(created.booking?.id).toBeTruthy()
    expect(created.booking.date).toBe(target.date)
    expect(created.booking.time).toBe(target.time)
    expect(created.booking.assistito?.codice).toBe('FAM-010')
    expect(created.message).toMatch(/Prenotazione attiva/)

    pendingCleanup = { email, bookingId: created.booking.id }

    // La prenotazione appena creata è visibile come prenotazione attiva.
    const afterCreate = await request.get(
      `${API}/banco-api/public/slots?email=${encodeURIComponent(email)}`
    )
    expect(afterCreate.status()).toBe(200)
    const afterCreatePayload = await afterCreate.json()
    expect(afterCreatePayload.existing_booking?.id).toBe(created.booking.id)

    const cancelResponse = await request.post(`${API}/banco-api/public/bookings/cancel`, {
      data: { email, booking_id: created.booking.id }
    })
    expect(cancelResponse.status()).toBe(200)
    const cancelled = await cancelResponse.json()
    expect(cancelled.message).toMatch(/annullata/i)

    pendingCleanup = null

    const afterCancel = await request.get(
      `${API}/banco-api/public/slots?email=${encodeURIComponent(email)}`
    )
    const afterCancelPayload = await afterCancel.json()
    expect(afterCancelPayload.existing_booking).toBeNull()
  })

  test('POST booking senza codice crea una prenotazione da associare', async ({ request }) => {
    const slotsResponse = await request.get(`${API}/banco-api/public/slots`)
    expect(slotsResponse.status()).toBe(200)
    const slots = await slotsResponse.json()
    const target = firstAvailableSlot(slots)
    expect(target, 'nessuno slot disponibile per il test').not.toBeNull()

    const email = uniqueEmail('nofamily')
    const createResponse = await request.post(`${API}/banco-api/public/bookings`, {
      data: { email, date: target.date, time: target.time }
    })

    expect([200, 201]).toContain(createResponse.status())
    const created = await createResponse.json()
    expect(created.booking?.id).toBeTruthy()
    expect(created.booking.assistito).toBeNull()
    expect(created.booking.stato).toBe('da_associare')
    expect(created.created_volunteer).toBe(true)
    expect(created.message).toMatch(/famiglia sarà associata/i)

    pendingCleanup = { email, bookingId: created.booking.id }

    const cancelResponse = await request.post(`${API}/banco-api/public/bookings/cancel`, {
      data: { email, booking_id: created.booking.id }
    })
    expect(cancelResponse.status()).toBe(200)
    pendingCleanup = null
  })

  test('POST booking fuori orario di apertura risponde 409', async ({ request }) => {
    const slotsResponse = await request.get(`${API}/banco-api/public/slots`)
    const slots = await slotsResponse.json()
    const target = firstAvailableSlot(slots)
    expect(target).not.toBeNull()

    const response = await request.post(`${API}/banco-api/public/bookings`, {
      data: {
        email: uniqueEmail('fuori-orario'),
        codice_assistito: 'FAM-010',
        date: target.date,
        time: '23:00'
      }
    })

    expect(response.status()).toBe(409)
    const payload = await response.json()
    expect(payload.message).toMatch(/orario di apertura/i)
  })

  test('POST booking oltre la finestra di 10 giorni risponde 409', async ({ request }) => {
    const response = await request.post(`${API}/banco-api/public/bookings`, {
      data: {
        email: uniqueEmail('oltre-finestra'),
        codice_assistito: 'FAM-010',
        date: isoDatePlusDays(30),
        time: '09:00'
      }
    })

    expect(response.status()).toBe(409)
    const payload = await response.json()
    expect(payload.message).toMatch(/finestra di prenotazione/i)
  })

  test('POST booking con dati non validi risponde 400', async ({ request }) => {
    const response = await request.post(`${API}/banco-api/public/bookings`, {
      data: {
        email: 'non-una-email',
        codice_assistito: 'FAM-010',
        date: isoDatePlusDays(1),
        time: '09:00'
      }
    })

    expect(response.status()).toBe(400)
    const payload = await response.json()
    expect(payload.message).toMatch(/email non valida/i)
  })

  test('check-in staff registra la consegna ed è idempotente', async ({ request }) => {
    const token = await loginStaff(request)
    const auth = { Authorization: `Bearer ${token}` }

    const slotsResponse = await request.get(`${API}/banco-api/public/slots`)
    const slots = await slotsResponse.json()
    const target = firstAvailableSlot(slots)
    expect(target).not.toBeNull()

    const email = CHECKIN_EMAIL
    const createResponse = await request.post(`${API}/banco-api/public/bookings`, {
      data: {
        email,
        codice_assistito: 'FAM-012',
        date: target.date,
        time: target.time
      }
    })
    expect([200, 201]).toContain(createResponse.status())
    const created = await createResponse.json()
    const bookingId = created.booking.id
    expect(bookingId).toBeTruthy()

    const firstCheckin = await request.post(`${API}/banco-api/staff/checkin`, {
      headers: auth,
      data: { booking_id: bookingId, esito: 'consegnato', motivo: null }
    })
    expect(firstCheckin.status()).toBe(201)
    const firstPayload = await firstCheckin.json()
    expect(firstPayload.booking?.stato).toBe('ritirata')
    expect(firstPayload.consegna?.id).toBeTruthy()

    // Doppio check-in: stessa consegna, nessun duplicato.
    const secondCheckin = await request.post(`${API}/banco-api/staff/checkin`, {
      headers: auth,
      data: { booking_id: bookingId, esito: 'consegnato', motivo: null }
    })
    expect(secondCheckin.status()).toBe(200)
    const secondPayload = await secondCheckin.json()
    expect(secondPayload.message).toMatch(/già registrato/i)
    expect(secondPayload.consegna.id).toBe(firstPayload.consegna.id)

    // La distribuzione del giorno riflette lo stato aggiornato.
    const distributionResponse = await request.get(
      `${API}/banco-api/staff/distribution?date=${target.date}`,
      { headers: auth }
    )
    expect(distributionResponse.status()).toBe(200)
    const distribution = await distributionResponse.json()
    const booking = distribution.bookings.find((item) => item.id === bookingId)
    expect(booking).toBeTruthy()
    expect(booking.stato).toBe('ritirata')
    expect(booking.time).toBe(target.time)
  })
})
