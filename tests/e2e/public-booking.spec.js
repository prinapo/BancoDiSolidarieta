import { expect, test } from '@playwright/test'
import {
  API_URL,
  hasStaffCredentials,
  STAFF_EMAIL,
  STAFF_PASSWORD
} from './support/env.js'

// Email usa-e-getta: nessun dato reale. Il cleanup in afterEach annulla
// l'eventuale prenotazione rimasta attiva se il test si interrompe.
let createdEmail = ''

function uniqueEmail(label) {
  return `e2e.public.${label}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
}

async function fetchPublicInfo(request) {
  try {
    const response = await request.get(`${API_URL}/banco-api/public/info`)
    if (response.ok()) {
      const payload = await response.json()
      return {
        bankName: payload?.bankName || 'Banco di Solidarietà',
        pickupLocation: payload?.pickupLocation || ''
      }
    }
  } catch {
    // L'endpoint potrebbe non essere ancora deployato in development.
  }
  return { bankName: 'Banco di Solidarietà', pickupLocation: '' }
}

async function enterEmail(page, email) {
  await page.getByLabel('La tua email').fill(email)
  await page.getByRole('button', { name: 'Continua' }).click()
  await expect(page.locator('.identity-row')).toContainText(email)
  await expect(page.getByRole('heading', { name: 'Data', exact: true })).toBeVisible()
}

async function loginStaff(request) {
  const response = await request.post(`${API_URL}/auth/login`, {
    data: { email: STAFF_EMAIL, password: STAFF_PASSWORD }
  })
  expect(response.status()).toBe(200)
  const payload = await response.json()
  const token = payload?.data?.access_token
  expect(token).toBeTruthy()
  return token
}

/**
 * Crea dati finti e usa-e-getta per i casi volontario riconosciuto:
 * famiglie (0 o piu) assegnate al volontario e cleanup completo.
 */
async function createRecognizedVolunteer(request, { familyNames = [] } = {}) {
  const token = await loginStaff(request)
  const headers = { Authorization: `Bearer ${token}` }
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase()
  const email = `e2e.public.assistiti.${suffix.toLowerCase()}@example.org`
  const created = {
    email,
    familyNames,
    families: [],
    assignmentIds: [],
    volunteerId: null
  }

  async function cleanup() {
    for (const id of created.assignmentIds) {
      await request
        .delete(`${API_URL}/banco-api/staff/assignments/${id}`, { headers })
        .catch(() => {})
    }
    if (created.volunteerId) {
      await request
        .delete(`${API_URL}/banco-api/staff/volunteers/${created.volunteerId}`, { headers })
        .catch(() => {})
    }
    for (const family of created.families) {
      await request
        .delete(`${API_URL}/banco-api/staff/assistiti/${family.id}`, { headers })
        .catch(() => {})
    }
  }
  created.cleanup = cleanup

  try {
    for (const [index, name] of familyNames.entries()) {
      const response = await request.post(`${API_URL}/banco-api/staff/assistiti`, {
        headers,
        data: {
          codice: `E2E-${suffix}-${index + 1}`,
          nome_referente: name,
          tipo: 'famiglia',
          stato: 'attivo'
        }
      })
      expect(response.status()).toBe(201)
      const payload = await response.json()
      created.families.push({ id: payload.assistito.id, code: payload.assistito.codice })
    }

    const volunteerResponse = await request.post(`${API_URL}/banco-api/staff/volunteers`, {
      headers,
      data: { nome: 'E2E', cognome: 'Assistiti', email, stato: 'attivo' }
    })
    expect(volunteerResponse.status()).toBe(201)
    created.volunteerId = (await volunteerResponse.json()).volunteer.id

    for (const family of created.families) {
      const assignmentResponse = await request.post(
        `${API_URL}/banco-api/staff/assignments`,
        {
          headers,
          data: { volontario_id: created.volunteerId, assistito_id: family.id }
        }
      )
      expect(assignmentResponse.status()).toBe(201)
      created.assignmentIds.push((await assignmentResponse.json()).assignment.id)
    }

    return created
  } catch (error) {
    await cleanup()
    throw error
  }
}

async function cancelLeftoverBooking(request, email) {
  if (!email) return
  try {
    const slotsResponse = await request.get(
      `${API_URL}/banco-api/public/slots?email=${encodeURIComponent(email)}`
    )
    if (!slotsResponse.ok()) return

    const payload = await slotsResponse.json()
    const existing = payload.existing_booking
    if (!existing?.id) return

    await request.post(`${API_URL}/banco-api/public/bookings/cancel`, {
      data: { email, booking_id: existing.id }
    })
  } catch {
    // Il cleanup non deve mascherare l'esito del test.
  }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Fixture evento usa-e-getta su un giorno con slot liberi (visibile quindi nel
 * calendario pubblico della finestra corrente), con cleanup via API staff.
 * Senza credenziali staff il test viene saltato esplicitamente.
 */
async function createTempEvent(request) {
  const token = await loginStaff(request)
  const headers = { Authorization: `Bearer ${token}` }

  const slotsResponse = await request.get(`${API_URL}/banco-api/public/slots`)
  expect(slotsResponse.status()).toBe(200)
  const slotsPayload = await slotsResponse.json()
  const day = (slotsPayload.days || []).find((item) =>
    (item.slots || []).some((slot) => slot.available)
  )
  expect(day, 'serve un giorno con uno slot libero per la fixture evento').toBeTruthy()

  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase()
  const titolo = `Scarico camion E2E ${suffix}`
  const ranges = [
    ['18:00', '19:00'],
    ['17:00', '18:00'],
    ['16:00', '17:00'],
    ['15:00', '16:00'],
    ['14:00', '15:00'],
    ['13:00', '14:00'],
    ['12:00', '13:00'],
    ['11:00', '12:00'],
    ['10:00', '11:00'],
    ['09:00', '10:00']
  ]

  let event = null
  for (const [oraInizio, oraFine] of ranges) {
    const response = await request.post(`${API_URL}/banco-api/staff/events`, {
      headers,
      data: {
        titolo,
        tipo: 'scarico_camion',
        data: day.date,
        ora_inizio: oraInizio,
        ora_fine: oraFine,
        colore: '',
        luogo: 'Piazzale E2E'
      }
    })
    if (response.status() === 201) {
      event = (await response.json()).event
      break
    }
    if (response.status() !== 409) {
      throw new Error(`Creazione evento fixture fallita (${response.status()}): ${await response.text()}`)
    }
  }
  expect(event, 'nessuna fascia oraria libera per la fixture evento').toBeTruthy()

  return {
    event,
    date: day.date,
    cleanup: async () => {
      await request
        .delete(`${API_URL}/banco-api/staff/events/${event.id}`, { headers })
        .catch(() => {})
    }
  }
}

async function ensureBookingView(page) {
  const selector = page.locator('.q-btn-dropdown').filter({ hasText: 'Scegli cosa vedere' })
  const heading = page.getByRole('heading', { name: /^Ora · / })
  await expect(selector.or(heading).first()).toBeVisible()
  if (await selector.isVisible().catch(() => false)) {
    const menu = page.locator('.event-menu-popup')
    if (!(await menu.isVisible().catch(() => false))) await selector.click()
    await expect(menu).toBeVisible()
    await menu.getByText('Prenotazione consegna').click()
  }
  await expect(heading).toBeVisible()
}

test.describe('Prenotazione pubblica', () => {
  test('non loggato: nessun pulsante menu e nessun drawer', async ({ page }) => {
    await page.goto('/prenota')

    await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0)
    await expect(page.locator('.q-drawer')).toHaveCount(0)
  })

  test('staff loggato: menu condiviso nell’header pubblico e navigazione', async ({ page, request }) => {
    test.skip(
      !hasStaffCredentials,
      'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test staff.'
    )
    const { bankName } = await fetchPublicInfo(request)

    await page.goto('/login')
    await page.getByLabel('Email').fill(STAFF_EMAIL)
    await page.getByLabel('Password').fill(STAFF_PASSWORD)
    await page.getByRole('button', { name: 'Entra' }).click()
    await page.waitForURL('**/dashboard')

    // Menu delle pagine staff invariato (stesse voci anche nell'header pubblico).
    const drawer = page.locator('.q-drawer')
    const menuButton = page.getByRole('button', { name: 'Menu' })
    await expect(menuButton).toBeVisible()
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText('Volontari', { exact: true })).toBeVisible()
    await expect(drawer.getByText('Utenti', { exact: true })).toBeVisible()
    await expect(drawer.getByText('Assegnazioni', { exact: true })).toBeVisible()

    await page.goto('/prenota')
    await expect(page.locator('.q-header')).toContainText(bankName)
    await expect(menuButton).toBeVisible()
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('.menu-group-label')).toHaveText([
      'Operatività',
      'Amministrazione',
      'Sicurezza'
    ])
    await expect(drawer.getByRole('link', { name: 'Volontari', exact: true })).toBeVisible()
    await expect(drawer.getByRole('link', { name: 'Utenti', exact: true })).toBeVisible()
    await expect(drawer.getByRole('link', { name: 'Assegnazioni', exact: true })).toBeVisible()
    const staffAccess = page.getByRole('link', { name: "Torna all'app" })
    await expect(staffAccess).toBeVisible()
    await expect(staffAccess).toHaveAttribute('href', '/dashboard')

    // Navigazione dal drawer pubblico verso una pagina staff.
    await drawer.getByRole('link', { name: 'Volontari', exact: true }).click()
    await page.waitForURL('**/volontari')
    await expect(page.getByRole('heading', { name: 'Volontari', exact: true })).toBeVisible()

    // Su mobile il drawer parte chiuso e si apre dal pulsante menu.
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/prenota')
    await expect(menuButton).toBeVisible()
    await expect(drawer).not.toBeVisible()
    await menuButton.click()
    await expect(drawer).toBeVisible()
    const noHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
    )
    expect(noHorizontalOverflow).toBe(true)
    await drawer.getByRole('link', { name: 'Assistiti', exact: true }).click()
    await page.waitForURL('**/assistiti')
    await expect(page.getByRole('heading', { name: 'Assistiti', exact: true })).toBeVisible()
  })

  test('volontario loggato: banner invariato e nessun menu', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('banco_access_token', 'e2e-volunteer-token')
      localStorage.setItem('banco_level', 'volontario')
    })
    await page.goto('/prenota')

    await expect(
      page.getByText('Accesso volontario: prenota dal link pubblico.')
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveCount(0)
    await expect(page.locator('.q-drawer')).toHaveCount(0)
  })

  test('espone il link di accesso staff dalla home', async ({ page, request }) => {
    const { bankName } = await fetchPublicInfo(request)
    await page.goto('/prenota')

    await expect(page.locator('.q-header')).toContainText(bankName)
    await expect(page).toHaveTitle(new RegExp(`${bankName}.*Prenota il tuo ritiro`))

    const staffLink = page.getByRole('link', { name: 'Accesso staff' })
    await expect(staffLink).toBeVisible()

    await staffLink.click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByText(bankName)).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entra' })).toBeVisible()
  })

  test.afterEach(async ({ request }) => {
    await cancelLeftoverBooking(request, createdEmail)
    createdEmail = ''
  })

  test('header, istruzioni, primo accesso email e calendario con slot', async ({ page, request }) => {
    const { bankName, pickupLocation } = await fetchPublicInfo(request)
    await page.goto('/prenota')

    await expect(page.locator('.q-header')).toContainText(bankName)
    await expect(page).toHaveTitle(new RegExp(`${bankName}.*Prenota il tuo ritiro`))
    await expect(
      page.getByRole('heading', { name: 'Prenota il tuo ritiro', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Prenota il ritiro del pacco')).toHaveCount(0)
    await expect(page.getByText(/Scegli un giorno dal calendario/)).toHaveCount(0)

    const infoButton = page.getByRole('button', {
      name: 'Istruzioni per la prenotazione'
    })
    await expect(infoButton).toBeVisible()
    await infoButton.click()

    const instructions = page.getByRole('dialog', {
      name: 'Come funziona la prenotazione'
    })
    await expect(instructions).toBeVisible()
    await expect(instructions).toHaveAttribute('aria-modal', 'true')
    await expect(instructions).toHaveAttribute('aria-labelledby', 'instructions-title')
    await expect
      .poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))))
      .toBe(true)
    await expect(instructions).toContainText(
      'Scegli un giorno dal calendario. Le prenotazioni dei ritiri sono aperte nei prossimi 10 giorni; gli eventi si possono prenotare dal loro giorno.'
    )
    if (pickupLocation) {
      await expect(instructions).toContainText(pickupLocation)
    }
    await page.keyboard.press('Escape')
    await expect(instructions).toBeHidden()
    await expect(infoButton).toBeFocused()

    await infoButton.click()
    await expect(instructions).toBeVisible()
    await instructions.getByRole('button', { name: 'Chiudi istruzioni' }).click()
    await expect(instructions).toBeHidden()
    await expect(infoButton).toBeFocused()

    await infoButton.click()
    await expect(instructions).toBeVisible()
    await instructions.getByRole('button', { name: 'Ho capito' }).click()
    await expect(instructions).toBeHidden()
    await expect(infoButton).toBeFocused()

    await expect(page.getByText('Prototipo con dati dimostrativi')).toBeVisible()

    // Primo accesso: niente calendario o slot finché manca l'email.
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toBeVisible()
    await expect(page.getByLabel('La tua email')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continua' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toHaveCount(0)
    await expect(page.locator('.slot-button')).toHaveCount(0)

    await enterEmail(page, uniqueEmail('view'))
    await expect(page.getByText('Stai prenotando come')).toHaveCount(0)
    await expect(page.getByText('Email riconosciuta')).toHaveCount(0)
    await expect(page.getByText('Scegli un giorno per vedere gli orari.')).toHaveCount(0)

    // Email non censita: blocco Assistiti con codice assistito, istruzioni nel modale.
    await expect(page.getByRole('heading', { name: 'Chi ritira' })).toHaveCount(0)
    await expect(page.getByText('Chi ritira')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Assistiti', exact: true })).toBeVisible()
    await expect(page.getByLabel('Codice assistito (opzionale)')).toBeVisible()
    await expect(page.getByText('Se non conosci il codice')).toHaveCount(0)

    const assistitiInfo = page.getByRole('button', { name: 'Istruzioni sugli assistiti' })
    const assistitiDialog = page.getByRole('dialog', {
      name: 'Come funziona la scelta degli assistiti'
    })
    await assistitiInfo.click()
    await expect(assistitiDialog).toBeVisible()
    await expect(assistitiDialog).toHaveAttribute('aria-modal', 'true')
    await expect(assistitiDialog).toHaveAttribute('aria-labelledby', 'assistiti-instructions-title')
    await expect
      .poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))))
      .toBe(true)
    await expect(assistitiDialog).toContainText('Se non conosci il codice')
    await expect(assistitiDialog).toContainText('lascia vuoto')
    await page.keyboard.press('Escape')
    await expect(assistitiDialog).toBeHidden()
    await expect(assistitiInfo).toBeFocused()

    await assistitiInfo.click()
    await expect(assistitiDialog).toBeVisible()
    await assistitiDialog.getByRole('button', { name: 'Chiudi istruzioni assistiti' }).click()
    await expect(assistitiDialog).toBeHidden()
    await expect(assistitiInfo).toBeFocused()

    await assistitiInfo.click()
    await expect(assistitiDialog).toBeVisible()
    await assistitiDialog.getByRole('button', { name: 'Ho capito' }).click()
    await expect(assistitiDialog).toBeHidden()
    await expect(assistitiInfo).toBeFocused()

    const days = page.locator('.public-calendar-day--bookable')
    await expect(days.first()).toBeVisible()
    expect(await days.count()).toBeGreaterThan(0)

    // Almeno un giorno deve essere selezionato e avere slot prenotabili.
    await expect(page.locator('.public-calendar-day[aria-pressed="true"]')).toHaveCount(1)

    await ensureBookingView(page)
    await expect(page.getByRole('heading', { name: "Scegli l'orario" })).toHaveCount(0)
    await expect(page.getByText('slot da 3 minuti')).toHaveCount(0)
    await expect(page.locator('.public-calendar-card h2')).toHaveText('Data')
    await expect(page.locator('#slot-picker-title')).toContainText(/^Ora · /)
    const availableSlots = page.locator('.slot-button:not([disabled])')
    await expect(availableSlots.first()).toBeVisible()
    expect(await availableSlots.count()).toBeGreaterThan(0)
    await expect(availableSlots.first()).not.toContainText('posti')

    // Gli slot non prenotabili sono disabilitati e solo colorati.
    const fullSlots = page.locator('.slot-button[disabled]')
    const fullCount = await fullSlots.count()
    if (fullCount > 0) {
      await expect(fullSlots.first()).toHaveClass(/slot-button--full/)
      await expect(fullSlots.first()).not.toContainText('posti')
    }
  })

  test('volontario con famiglie: blocco Assistiti compatto, selezione e modale', async ({ page, request }) => {
    test.skip(
      !hasStaffCredentials,
      'Servono credenziali staff per creare un volontario demo con famiglie.'
    )
    const fixture = await createRecognizedVolunteer(request, {
      familyNames: ['E2E Famiglia Uno', 'E2E Famiglia Due']
    })

    try {
      await page.goto('/prenota')
      await enterEmail(page, fixture.email)

      // Riga identità compatta ancora con Cambia.
      await expect(page.locator('.identity-row').getByRole('button', { name: 'Cambia' })).toBeVisible()

      const card = page.locator('.assistiti-card')
      await expect(card).toBeVisible()
      await expect(card.getByRole('heading', { name: 'Assistiti', exact: true })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Chi ritira' })).toHaveCount(0)
      await expect(page.getByText('Le famiglie sono già selezionate')).toHaveCount(0)

      // Lista compatta: checkbox dense, target touch >=44px e nessun overflow a 360px.
      await page.setViewportSize({ width: 360, height: 800 })
      const options = card.locator('.family-options .q-checkbox')
      await expect(options).toHaveCount(2)
      await expect(card.locator('.family-options .q-checkbox--dense')).toHaveCount(2)
      // L'ordine restituito dall'API non è contrattuale: individua per etichetta.
      const optionUno = options.filter({ hasText: 'E2E Famiglia Uno' })
      const optionDue = options.filter({ hasText: 'E2E Famiglia Due' })
      await expect(optionUno).toHaveCount(1)
      await expect(optionDue).toHaveCount(1)
      await expect(optionUno).toHaveAttribute('aria-checked', 'true')
      await expect(optionDue).toHaveAttribute('aria-checked', 'true')
      const optionBox = await optionUno.boundingBox()
      expect(optionBox?.height ?? 0).toBeGreaterThanOrEqual(44)
      const layout = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      }))
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth)

      // La selezione esistente resta modificabile.
      await optionDue.click()
      await expect(optionDue).toHaveAttribute('aria-checked', 'false')
      await expect(optionUno).toHaveAttribute('aria-checked', 'true')

      // Icona info accanto al titolo: modale accessibile, chiusura con Esc/close/Ho capito.
      const infoButton = card.getByRole('button', { name: 'Istruzioni sugli assistiti' })
      const dialog = page.getByRole('dialog', {
        name: 'Come funziona la scelta degli assistiti'
      })
      await infoButton.click()
      await expect(dialog).toBeVisible()
      await expect(dialog).toHaveAttribute('aria-modal', 'true')
      await expect(dialog).toHaveAttribute('aria-labelledby', 'assistiti-instructions-title')
      await expect
        .poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))))
        .toBe(true)
      await expect(dialog).toContainText('togli la spunta')
      await expect(dialog).toContainText('Se non ne resta nessuna')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      await expect(infoButton).toBeFocused()

      await infoButton.click()
      await expect(dialog).toBeVisible()
      await dialog.getByRole('button', { name: 'Chiudi istruzioni assistiti' }).click()
      await expect(dialog).toBeHidden()
      await expect(infoButton).toBeFocused()

      await infoButton.click()
      await expect(dialog).toBeVisible()
      await dialog.getByRole('button', { name: 'Ho capito' }).click()
      await expect(dialog).toBeHidden()
      await expect(infoButton).toBeFocused()
    } finally {
      await fixture.cleanup()
    }
  })

  test('volontario senza famiglie: blocco Assistiti e codice nascosti', async ({ page, request }) => {
    test.skip(
      !hasStaffCredentials,
      'Servono credenziali staff per creare un volontario demo senza famiglie.'
    )
    const fixture = await createRecognizedVolunteer(request, { familyNames: [] })

    try {
      await page.goto('/prenota')
      await enterEmail(page, fixture.email)

      await expect(page.locator('.identity-row')).toContainText(fixture.email)
      await expect(page.locator('.identity-row').getByRole('button', { name: 'Cambia' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Assistiti', exact: true })).toHaveCount(0)
      await expect(page.locator('.assistiti-card')).toHaveCount(0)
      await expect(page.getByLabel('Codice assistito (opzionale)')).toHaveCount(0)
      await expect(page.getByText('Chi ritira')).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Data', exact: true })).toBeVisible()
    } finally {
      await fixture.cleanup()
    }
  })

  test('cliccando un giorno con un evento mostra il blocco evento', async ({ page, request }) => {
    test.skip(
      !hasStaffCredentials,
      'Servono credenziali staff per creare un evento demo temporaneo.'
    )
    const fixture = await createTempEvent(request)

    try {
      await page.goto('/prenota')
      await enterEmail(page, uniqueEmail('event'))

      // La fixture è nel mese del primo giorno prenotabile, già mostrato dal calendario.
      const eventDay = page
        .getByRole('button', { name: new RegExp(escapeRegExp(fixture.event.titolo), 'i') })
        .first()
      await expect(eventDay).toBeVisible()
      await eventDay.click()

      const selector = page.locator('.q-btn-dropdown').filter({ hasText: 'Scegli cosa vedere' })
      if (await selector.count()) {
        const menu = page.locator('.event-menu-popup')
        if (!(await menu.isVisible().catch(() => false))) await selector.click()
        await expect(menu).toBeVisible()
        await menu.getByText(fixture.event.titolo).click()
      }

      await expect(
        page.locator('.public-event').filter({ hasText: fixture.event.titolo }).first()
      ).toBeVisible()
    } finally {
      await fixture.cleanup()
    }
  })

  test('con consegna ed evento mostra il selettore', async ({ page, request }) => {
    test.skip(
      !hasStaffCredentials,
      'Servono credenziali staff per creare un evento demo temporaneo.'
    )
    const fixture = await createTempEvent(request)

    try {
      const month = fixture.date.slice(0, 7)
      const response = await request.get(
        `${API_URL}/banco-api/public/calendar?month=${encodeURIComponent(month)}`
      )
      expect(response.ok()).toBeTruthy()
      const payload = await response.json()
      const day = payload.days.find(
        (item) =>
          item.date === fixture.date &&
          item.slots?.some((slot) => slot.available) &&
          item.events?.some((event) => event.id === fixture.event.id)
      )
      expect(day, 'il giorno della fixture deve avere consegne ed evento').toBeTruthy()

      const event = day.events.find((item) => item.id === fixture.event.id)
      const escaped = escapeRegExp(event.titolo)
      await page.goto('/prenota')
      await enterEmail(page, uniqueEmail('selector'))

      await page
        .getByRole('button', { name: new RegExp(`consegne.*${escaped}|${escaped}.*consegne`, 'i') })
        .first()
        .click()

      await expect(page.locator('.q-btn-dropdown')).toContainText('Scegli cosa vedere')
      await expect(page.locator('.slot-button')).toHaveCount(0)
      await expect(page.locator('.public-event')).toHaveCount(0)

      await page.locator('.event-menu-popup').getByText('Prenotazione consegna').click()
      await expect(page.locator('.slot-button').first()).toBeVisible()
      await expect(page.locator('.public-event')).toHaveCount(0)

      await page.locator('.q-btn-dropdown').click()
      await page.locator('.event-menu-popup').getByText(event.titolo).click()
      await expect(page.locator('.public-event').first()).toBeVisible()
      await expect(page.locator('.slot-button')).toHaveCount(0)
    } finally {
      await fixture.cleanup()
    }
  })

  test('layout pubblico: 920px su desktop, nessuno scroll orizzontale a 360px e 1280px', async ({ page }) => {
    await page.goto('/prenota')
    await enterEmail(page, uniqueEmail('layout'))

    const measureLayout = () =>
      page.evaluate(() => {
        const container = document.querySelector('.public-container')
        const rect = container?.getBoundingClientRect()
        return {
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
          containerWidth: rect?.width ?? 0,
          containerLeft: rect?.left ?? 0,
          containerRight: rect?.right ?? 0
        }
      })

    await page.setViewportSize({ width: 360, height: 800 })
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toBeVisible()
    let layout = await measureLayout()
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth)
    expect(Math.round(layout.containerWidth)).toBe(360)

    await page.setViewportSize({ width: 1280, height: 900 })
    layout = await measureLayout()
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth)
    expect(Math.round(layout.containerWidth)).toBe(920)
    expect(Math.round(layout.containerLeft)).toBe(180)
    expect(Math.round(layout.containerRight)).toBe(1100)
  })

  test('celle giorno e orari quadrate e della stessa dimensione a 360px e 1280px', async ({ page }) => {
    await page.goto('/prenota')
    await enterEmail(page, uniqueEmail('square'))
    await ensureBookingView(page)
    await expect(page.locator('.slot-button').first()).toBeVisible()

    const measureCell = (selector) =>
      page.evaluate((sel) => {
        const element = document.querySelector(sel)
        const rect = element?.getBoundingClientRect()
        const style = element ? getComputedStyle(element) : null
        const time = document.querySelector('.slot-time')
        return {
          width: rect?.width ?? 0,
          height: rect?.height ?? 0,
          radius: style?.borderTopLeftRadius ?? '',
          borderWidth: style?.borderTopWidth ?? '',
          fontWeight: time ? getComputedStyle(time).fontWeight : '',
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth
        }
      }, selector)

    for (const viewport of [
      { width: 360, height: 800 },
      { width: 1280, height: 900 }
    ]) {
      await page.setViewportSize(viewport)
      await expect(page.locator('.public-calendar-day').first()).toBeVisible()

      const day = await measureCell('.public-calendar-day')
      const slot = await measureCell('.slot-button')

      expect(day.width).toBeGreaterThanOrEqual(44)
      expect(Math.abs(day.width - day.height)).toBeLessThanOrEqual(1)
      expect(slot.width).toBeGreaterThanOrEqual(44)
      expect(Math.abs(slot.width - slot.height)).toBeLessThanOrEqual(1)
      expect(Math.abs(day.width - slot.width)).toBeLessThanOrEqual(1)
      expect(slot.radius).toBe(day.radius)
      expect(slot.borderWidth).toBe(day.borderWidth)
      expect(slot.borderWidth).toBe('1px')
      expect(Number(slot.fontWeight)).toBeLessThan(700)
      expect(slot.scrollWidth).toBeLessThanOrEqual(slot.clientWidth)
    }
  })

  test('email nuova: riga compatta, prenota e poi annulla', async ({ page }) => {
    const email = uniqueEmail('booking')
    createdEmail = email

    await page.goto('/prenota')

    // Primo accesso: il calendario non è disponibile senza email.
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toHaveCount(0)

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()

    // Email non censita: riga compatta con Cambia, si procede a Data/Ora.
    const identityRow = page.locator('.identity-row')
    await expect(identityRow).toContainText(email)
    await expect(identityRow.getByRole('button', { name: 'Cambia' })).toBeVisible()
    await expect(page.getByText('Stai prenotando come')).toHaveCount(0)
    await expect(page.getByText('Email riconosciuta')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toBeVisible()

    // Seleziona esplicitamente il primo giorno e il primo slot libero.
    await page.locator('.public-calendar-day--bookable').first().click()
    await ensureBookingView(page)
    const firstSlot = page.locator('.slot-button:not([disabled])').first()
    await expect(firstSlot).toBeVisible()
    const slotTime = (await firstSlot.innerText()).split('\n')[0].trim()

    await firstSlot.click()

    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expect(dialog).not.toContainText(/FAM-\d{3}/)
    await expect(dialog).toContainText('Famiglia da associare al ritiro')

    const bookingResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/public/bookings') &&
        response.request().method() === 'POST'
    )
    await dialog.getByRole('button', { name: 'Conferma prenotazione' }).click()

    const response = await bookingResponse
    expect([200, 201]).toContain(response.status())
    // 201 = nuova prenotazione; 200 = sostituzione di una prenotazione attiva.
    const bookingPayload = await response.json()
    expect(bookingPayload.booking?.id).toBeTruthy()

    await expect(
      page.locator('.q-banner').filter({ hasText: /attiva/i }).first()
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'La tua prenotazione' })).toBeVisible()

    const activeBooking = page.locator('.active-booking')
    await expect(activeBooking).not.toContainText(/FAM-\d{3}/)
    await expect(activeBooking).toContainText('Famiglia da associare al ritiro')
    await expect(activeBooking).toContainText(slotTime)

    // Cliccare lo slot prenotato chiede conferma di annullamento.
    const mySlot = page.getByRole('button', {
      name: new RegExp(`^${slotTime}, la tua prenotazione`)
    })
    await expect(mySlot).toBeVisible()
    await mySlot.click()

    const cancelDialog = page.getByRole('dialog', { name: 'Annullare la prenotazione?' })
    await expect(cancelDialog).toBeVisible()
    await expect(cancelDialog).not.toContainText(/FAM-\d{3}/)
    await expect(cancelDialog).toContainText('Famiglia da associare al ritiro')

    const cancelResponse = page.waitForResponse(
      (res) =>
        res.url().includes('/banco-api/public/bookings/cancel') &&
        res.request().method() === 'POST'
    )
    await cancelDialog.getByRole('button', { name: 'Annulla prenotazione' }).click()

    expect((await cancelResponse).status()).toBe(200)

    await expect(
      page.locator('[role="status"]').filter({ hasText: /Prenotazione annullata/ })
    ).toBeVisible()
    await expect(page.locator('.active-booking')).toHaveCount(0)

    // Lo slot torna disponibile dopo l'annullamento.
    await expect(
      page.getByRole('button', { name: new RegExp(`^${slotTime},.*disponibile`) })
    ).toBeEnabled()

    createdEmail = ''
  })

  test('email salvata: riga compatta e Cambia torna al campo email', async ({ page }) => {
    const email = uniqueEmail('persist')

    await page.goto('/prenota')

    await expect(page.locator('.identity-row')).toHaveCount(0)
    await expect(page.getByLabel('La tua email')).toBeVisible()

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()

    const row = page.locator('.identity-row')
    await expect(row).toBeVisible()
    await expect(row).toContainText(email)
    await expect(row.getByRole('button', { name: 'Cambia' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toHaveCount(0)
    await expect(page.getByText('Stai prenotando come')).toHaveCount(0)
    await expect(page.getByText('Email riconosciuta')).toHaveCount(0)

    // L'email resta salvata al reload: niente card grande, una sola riga compatta.
    await page.reload()
    await expect(row).toContainText(email)
    await expect(row.getByRole('button', { name: 'Cambia' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toBeVisible()

    await row.getByRole('button', { name: 'Cambia' }).click()
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toBeVisible()
    await expect(page.getByLabel('La tua email')).toBeVisible()
    await expect(page.locator('.identity-row')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Data', exact: true })).toHaveCount(0)
    await expect(page.locator('.slot-button')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('banco_public_email'))).toBeNull()
  })
})
