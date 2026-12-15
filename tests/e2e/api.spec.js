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

  test('prenotazione da associare: check-in bloccato e associazione famiglia', async ({
    request
  }) => {
    const token = await loginStaff(request)
    const auth = { Authorization: `Bearer ${token}` }

    const slotsResponse = await request.get(`${API}/banco-api/public/slots`)
    expect(slotsResponse.status()).toBe(200)
    const slots = await slotsResponse.json()
    const target = firstAvailableSlot(slots)
    expect(target, 'nessuno slot disponibile per il test').not.toBeNull()

    const email = uniqueEmail('associate')
    const createResponse = await request.post(`${API}/banco-api/public/bookings`, {
      data: { email, date: target.date, time: target.time }
    })
    expect([200, 201]).toContain(createResponse.status())
    const created = await createResponse.json()
    const bookingId = created.booking.id
    expect(created.booking.stato).toBe('da_associare')

    const volunteerResponse = await request.get(`${API}/banco-api/staff/volunteers`, {
      headers: auth,
      params: { search: email }
    })
    expect(volunteerResponse.status()).toBe(200)
    const volunteers = (await volunteerResponse.json()).volunteers || []
    const volunteer = volunteers.find((item) => item.email === email)

    const assistitiResponse = await request.get(`${API}/banco-api/staff/assistiti`, {
      headers: auth
    })
    expect(assistitiResponse.status()).toBe(200)
    const assistiti = ((await assistitiResponse.json()).assistiti || []).filter(
      (item) => item.stato === 'attivo'
    )
    test.skip(assistiti.length < 2, 'Servono almeno due famiglie attive per il test.')
    const [assistito, secondAssistito] = assistiti

    try {
      // Senza famiglia il check-in è rifiutato per entrambi gli esiti.
      for (const esito of ['consegnato', 'non_venuto']) {
        const blocked = await request.post(`${API}/banco-api/staff/checkin`, {
          headers: auth,
          data: { booking_id: bookingId, esito }
        })
        expect(blocked.status()).toBe(409)
      }

      const associateResponse = await request.post(
        `${API}/banco-api/staff/bookings/${bookingId}/associate`,
        { headers: auth, data: { assistito_ids: [assistito.id] } }
      )
      expect(associateResponse.status()).toBe(200)
      const associated = await associateResponse.json()
      expect(associated.booking.assistito.id).toBe(assistito.id)
      expect(associated.booking.stato).toBe('attiva')
      expect(associated.booking.famiglie).toHaveLength(1)
      expect(associated.assignment?.id).toBeTruthy()
      expect(associated.assignment.created).toBe(true)

      // Modifica famiglie: aggiunge la seconda famiglia alla prenotazione.
      const updatedResponse = await request.post(
        `${API}/banco-api/staff/bookings/${bookingId}/associate`,
        { headers: auth, data: { assistito_ids: [assistito.id, secondAssistito.id] } }
      )
      expect(updatedResponse.status()).toBe(200)
      const updated = await updatedResponse.json()
      expect(updated.booking.famiglie).toHaveLength(2)
      expect(updated.booking.assistito.id).toBe(assistito.id)
      expect(updated.assignments).toHaveLength(2)
      expect(updated.assignments.every((item) => item.id)).toBe(true)

      // Check-in indipendente della sola prima famiglia.
      const firstCheckin = await request.post(`${API}/banco-api/staff/checkin`, {
        headers: auth,
        data: { booking_id: bookingId, esito: 'consegnato', assistito_id: assistito.id }
      })
      expect(firstCheckin.status()).toBe(201)
      expect((await firstCheckin.json()).booking.stato).toBe('attiva')

      const afterFirst = await request.get(
        `${API}/banco-api/staff/distribution?date=${target.date}`,
        { headers: auth }
      )
      const rows = (await afterFirst.json()).bookings.find((item) => item.id === bookingId)
      expect(rows.famiglie.find((item) => item.id === assistito.id).consegna?.esito).toBe(
        'consegnato'
      )
      expect(rows.famiglie.find((item) => item.id === secondAssistito.id).consegna).toBeNull()

      // Undo della sola prima famiglia.
      const undo = await request.post(`${API}/banco-api/staff/checkin/undo`, {
        headers: auth,
        data: { booking_id: bookingId, assistito_id: assistito.id }
      })
      expect(undo.status()).toBe(200)
      const afterUndo = await request.get(
        `${API}/banco-api/staff/distribution?date=${target.date}`,
        { headers: auth }
      )
      const undone = (await afterUndo.json()).bookings.find((item) => item.id === bookingId)
      expect(undone.famiglie.find((item) => item.id === assistito.id).consegna).toBeNull()
      expect(undone.stato).toBe('attiva')
    } finally {
      // Cleanup: annulla la prenotazione, l'assegnazione creata e il volontario.
      await request.post(`${API}/banco-api/staff/bookings/${bookingId}/cancel`, {
        headers: auth,
        data: {}
      })
      const assignmentsResponse = await request.get(`${API}/banco-api/staff/assignments`, {
        headers: auth,
        params: { search: email }
      })
      const assignments = (await assignmentsResponse.json()).assignments || []
      for (const assignment of assignments) {
        if (assignment.volontario?.email === email) {
          await request.delete(`${API}/banco-api/staff/assignments/${assignment.id}`, {
            headers: auth
          })
        }
      }
      if (volunteer) {
        await request.delete(`${API}/banco-api/staff/volunteers/${volunteer.id}`, {
          headers: auth
        })
      }
    }
  })

  test('eventi: iscrizione pubblica e lista partecipanti staff', async ({ request }) => {
    const eventsResponse = await request.get(`${API}/banco-api/public/events`)
    expect(eventsResponse.status()).toBe(200)
    const eventsPayload = await eventsResponse.json()
    expect(eventsPayload.events.length).toBeGreaterThan(0)
    const event = eventsPayload.events[0]

    const email = uniqueEmail('event')
    const signupResponse = await request.post(
      `${API}/banco-api/public/events/${event.id}/signup`,
      { data: { email } }
    )
    expect([200, 201]).toContain(signupResponse.status())

    const token = await loginStaff(request)
    const staffResponse = await request.get(`${API}/banco-api/staff/events`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    expect(staffResponse.status()).toBe(200)
    const staffPayload = await staffResponse.json()
    const staffEvent = staffPayload.events.find((item) => item.id === event.id)
    expect(staffEvent).toBeTruthy()
    expect(staffEvent.partecipanti.some((person) => person.email === email)).toBe(true)

    const cancelResponse = await request.post(
      `${API}/banco-api/public/events/${event.id}/cancel`,
      { data: { email } }
    )
    expect(cancelResponse.status()).toBe(200)
  })

  test('eventi: sovrapposizione, modifica ed eliminazione', async ({ request }) => {
    const token = await loginStaff(request)
    const headers = { Authorization: `Bearer ${token}` }
    const eventsResponse = await request.get(`${API}/banco-api/staff/events`, { headers })
    expect(eventsResponse.status()).toBe(200)
    const { events } = await eventsResponse.json()
    expect(events.length).toBeGreaterThan(0)

    const existing = events[0]
    const overlap = await request.post(`${API}/banco-api/staff/events`, {
      headers,
      data: {
        titolo: 'Test overlap',
        tipo: 'altro',
        data: existing.data,
        ora_inizio: existing.ora_inizio,
        ora_fine: existing.ora_fine || existing.ora_inizio,
        colore: ''
      }
    })
    expect(overlap.status()).toBe(409)

    const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10)
    const created = await request.post(`${API}/banco-api/staff/events`, {
      headers,
      data: {
        titolo: 'Test evento API',
        tipo: 'altro',
        data: future,
        ora_inizio: '12:00',
        ora_fine: '13:00',
        colore: ''
      }
    })
    expect(created.status()).toBe(201)
    const createdEvent = (await created.json()).event

    const updated = await request.patch(
      `${API}/banco-api/staff/events/${createdEvent.id}`,
      { headers, data: { ...createdEvent, titolo: 'Test evento API aggiornato' } }
    )
    expect(updated.status()).toBe(200)

    const removed = await request.delete(
      `${API}/banco-api/staff/events/${createdEvent.id}`,
      { headers }
    )
    expect(removed.status()).toBe(200)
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

  test('volontario: scollega account e poi elimina', async ({ request }) => {
    const token = await loginStaff(request)
    const auth = { Authorization: `Bearer ${token}` }
    const email = uniqueEmail('unlink')
    const accessValue = `T${globalThis.crypto.randomUUID()}aA1`

    const volunteerResponse = await request.post(`${API}/banco-api/staff/volunteers`, {
      headers: auth,
      data: { nome: 'E2E', cognome: 'Scollega', email, stato: 'attivo' }
    })
    expect(volunteerResponse.status()).toBe(201)
    const volunteer = (await volunteerResponse.json()).volunteer

    const userResponse = await request.post(`${API}/banco-api/staff/users`, {
      headers: auth,
      data: {
        email,
        password: accessValue,
        level: 'volontario',
        volontario_id: volunteer.id
      }
    })
    expect(userResponse.status()).toBe(201)

    // L'eliminazione diretta è bloccata finché l'account è collegato.
    const blocked = await request.delete(
      `${API}/banco-api/staff/volunteers/${volunteer.id}`,
      { headers: auth }
    )
    expect(blocked.status()).toBe(409)

    const unlink = await request.post(
      `${API}/banco-api/staff/volunteers/${volunteer.id}/unlink-account`,
      { headers: auth }
    )
    expect(unlink.status()).toBe(200)
    const unlinked = await unlink.json()
    expect(unlinked.volunteer.user).toBeNull()
    expect(unlinked.volunteer.id).toBe(volunteer.id)

    // L'utente Directus non esiste più.
    const loginAfter = await request.post(`${API}/auth/login`, {
      data: { email, password: accessValue }
    })
    expect(loginAfter.status()).toBe(401)

    const deleteResponse = await request.delete(
      `${API}/banco-api/staff/volunteers/${volunteer.id}`,
      { headers: auth }
    )
    expect(deleteResponse.status()).toBe(200)
  })

  test('consegna senza prenotazione annullata: la famiglia torna non prenotata', async ({
    request
  }) => {
    const token = await loginStaff(request)
    const auth = { Authorization: `Bearer ${token}` }

    const distributionResponse = await request.get(
      `${API}/banco-api/staff/distribution`,
      { headers: auth }
    )
    expect(distributionResponse.status()).toBe(200)
    const distribution = await distributionResponse.json()
    const date = distribution.date

    const assistitiResponse = await request.get(
      `${API}/items/assistiti?limit=-1&filter[stato][_eq]=attivo&fields=id`,
      { headers: auth }
    )
    expect(assistitiResponse.status()).toBe(200)
    const assistiti = (await assistitiResponse.json()).data || []
    const booked = new Set(
      (distribution.bookings || []).map((item) => item.assistito?.id).filter(Boolean)
    )
    const target = assistiti.find((item) => !booked.has(item.id))
    test.skip(!target, 'Nessuna famiglia attiva libera per il test walk-in.')

    const walkinResponse = await request.post(`${API}/banco-api/staff/walkin`, {
      headers: auth,
      data: { assistito_id: target.id }
    })
    expect(walkinResponse.status()).toBe(201)
    const bookingId = (await walkinResponse.json()).booking?.id
    expect(bookingId).toBeTruthy()

    try {
      const afterWalkin = await request.get(
        `${API}/banco-api/staff/distribution?date=${date}`,
        { headers: auth }
      )
      const row = (await afterWalkin.json()).bookings.find(
        (item) => item.id === bookingId
      )
      expect(row?.walkin).toBe(true)
      expect(row?.stato).toBe('ritirata')

      const undoResponse = await request.post(`${API}/banco-api/staff/checkin/undo`, {
        headers: auth,
        data: { booking_id: bookingId }
      })
      expect(undoResponse.status()).toBe(200)
      expect((await undoResponse.json()).walkin).toBe(true)

      const afterUndo = await request.get(
        `${API}/banco-api/staff/distribution?date=${date}`,
        { headers: auth }
      )
      const stillBooked = (await afterUndo.json()).bookings.some(
        (item) => item.id === bookingId
      )
      expect(stillBooked).toBe(false)
    } finally {
      // Se il test fallisce prima dell'undo, rimuove la prenotazione tecnica.
      const consegneResponse = await request.get(
        `${API}/items/consegne?filter[prenotazione][_eq]=${bookingId}&fields=id`,
        { headers: auth }
      )
      for (const item of (await consegneResponse.json()).data || []) {
        await request.delete(`${API}/items/consegne/${item.id}`, { headers: auth })
      }
      await request.delete(`${API}/items/prenotazioni/${bookingId}`, { headers: auth })
    }
  })

  test('prenotazione multi-famiglia restituisce tutte le famiglie', async ({ request }) => {
    const token = await loginStaff(request)
    const auth = { Authorization: `Bearer ${token}` }
    const email = uniqueEmail('multi')

    const volunteerResponse = await request.post(`${API}/banco-api/staff/volunteers`, {
      headers: auth,
      data: { nome: 'E2E', cognome: 'Multi', email, stato: 'attivo' }
    })
    expect(volunteerResponse.status()).toBe(201)
    const volunteer = (await volunteerResponse.json()).volunteer

    const assistitiResponse = await request.get(`${API}/banco-api/staff/assistiti`, {
      headers: auth
    })
    expect(assistitiResponse.status()).toBe(200)
    const assistiti = ((await assistitiResponse.json()).assistiti || [])
      .filter((item) => item.stato === 'attivo')
      .slice(0, 2)
    test.skip(assistiti.length < 2, 'Servono almeno due assistiti attivi in sviluppo.')

    const assignmentIds = []
    for (const assistito of assistiti) {
      const response = await request.post(`${API}/banco-api/staff/assignments`, {
        headers: auth,
        data: { volontario_id: volunteer.id, assistito_id: assistito.id }
      })
      expect(response.status()).toBe(201)
      assignmentIds.push((await response.json()).assignment.id)
    }

    try {
      const slotsResponse = await request.get(
        `${API}/banco-api/public/slots?email=${encodeURIComponent(email)}`
      )
      expect(slotsResponse.status()).toBe(200)
      const slots = await slotsResponse.json()
      expect(slots.volunteer.assistiti).toHaveLength(2)
      const target = firstAvailableSlot(slots)
      expect(target, 'nessuno slot disponibile per il test').not.toBeNull()

      const bookingResponse = await request.post(`${API}/banco-api/public/bookings`, {
        data: {
          email,
          codici_assistiti: assistiti.map((item) => item.codice),
          date: target.date,
          time: target.time
        }
      })
      expect([200, 201]).toContain(bookingResponse.status())
      const created = await bookingResponse.json()
      expect(created.booking.famiglie).toHaveLength(2)
      expect(created.booking.famiglie.map((item) => item.nome_referente)).toEqual(
        assistiti.map((item) => item.nome_referente)
      )

      const afterResponse = await request.get(
        `${API}/banco-api/public/slots?email=${encodeURIComponent(email)}`
      )
      const after = await afterResponse.json()
      expect(after.existing_booking.famiglie).toHaveLength(2)

      const cancelResponse = await request.post(`${API}/banco-api/public/bookings/cancel`, {
        data: { email, booking_id: created.booking.id }
      })
      expect(cancelResponse.status()).toBe(200)
    } finally {
      for (const id of assignmentIds) {
        if (id) {
          await request.delete(`${API}/banco-api/staff/assignments/${id}`, { headers: auth })
        }
      }
      await request.delete(`${API}/banco-api/staff/volunteers/${volunteer.id}`, {
        headers: auth
      })
    }
  })
})
