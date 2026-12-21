import { expect, test } from '@playwright/test'
import { API_URL } from './support/env.js'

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
  await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible()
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

async function ensureBookingView(page) {
  const selector = page.locator('.q-btn-dropdown').filter({ hasText: 'Scegli cosa vedere' })
  const heading = page.getByRole('heading', { name: "Scegli l'orario" })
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
    await expect(instructions).toContainText(
      'Scegli un giorno dal calendario. Le prenotazioni dei ritiri sono aperte nei prossimi 10 giorni; gli eventi si possono prenotare dal loro giorno.'
    )
    if (pickupLocation) {
      await expect(instructions).toContainText(pickupLocation)
    }
    await page.keyboard.press('Escape')
    await expect(instructions).toBeHidden()

    await infoButton.click()
    await expect(instructions).toBeVisible()
    await instructions.getByRole('button', { name: 'Chiudi istruzioni' }).click()
    await expect(instructions).toBeHidden()

    await expect(page.getByText('Prototipo con dati dimostrativi')).toBeVisible()

    // Primo accesso: niente calendario o slot finché manca l'email.
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toBeVisible()
    await expect(page.getByLabel('La tua email')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continua' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toHaveCount(0)
    await expect(page.locator('.slot-button')).toHaveCount(0)

    await enterEmail(page, uniqueEmail('view'))
    await expect(page.getByText('Stai prenotando come')).toHaveCount(0)
    await expect(page.getByText('Email riconosciuta')).toHaveCount(0)
    await expect(page.getByText('Scegli un giorno per vedere gli orari.')).toHaveCount(0)

    const days = page.locator('.public-calendar-day--bookable')
    await expect(days.first()).toBeVisible()
    expect(await days.count()).toBeGreaterThan(0)

    // Almeno un giorno deve essere selezionato e avere slot prenotabili.
    await expect(page.locator('.public-calendar-day[aria-pressed="true"]')).toHaveCount(1)

    await ensureBookingView(page)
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

  test('cliccando un giorno con un evento mostra il blocco evento', async ({ page }) => {
    await page.goto('/prenota')
    await enterEmail(page, uniqueEmail('event'))

    let eventDay = page.getByRole('button', { name: /Scarico camion/i }).first()
    if ((await eventDay.count()) === 0) {
      await page.getByRole('button', { name: 'Mese successivo' }).click()
      await page.waitForTimeout(400)
      eventDay = page.getByRole('button', { name: /Scarico camion/i }).first()
    }

    await expect(eventDay).toBeVisible()
    await eventDay.click()

    const selector = page.locator('.q-btn-dropdown').filter({ hasText: 'Scegli cosa vedere' })
    if (await selector.count()) {
      const menu = page.locator('.event-menu-popup')
      if (!(await menu.isVisible().catch(() => false))) await selector.click()
      await expect(menu).toBeVisible()
      await menu.getByText('Scarico camion').click()
    }

    await expect(
      page.locator('.public-event').filter({ hasText: 'Scarico camion' }).first()
    ).toBeVisible()
  })

  test('con consegna ed evento mostra il selettore', async ({ page, request }) => {
    const month = new Date()
      .toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' })
      .slice(0, 7)
    const response = await request.get(
      `${API_URL}/banco-api/public/calendar?month=${encodeURIComponent(month)}`
    )
    expect(response.ok()).toBeTruthy()
    const payload = await response.json()
    const day = payload.days.find(
      (item) => item.slots?.length && item.events?.length && item.date.startsWith(month)
    )
    test.skip(!day, 'nessun giorno demo con consegna ed evento nello stesso mese')

    const event = day.events[0]
    const escaped = event.titolo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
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
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible()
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

  test('email nuova: riga compatta, prenota e poi annulla', async ({ page }) => {
    const email = uniqueEmail('booking')
    createdEmail = email

    await page.goto('/prenota')

    // Primo accesso: il calendario non è disponibile senza email.
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toHaveCount(0)

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()

    // Email non censita: riga compatta con Cambia, si procede a Data/Ora.
    const identityRow = page.locator('.identity-row')
    await expect(identityRow).toContainText(email)
    await expect(identityRow.getByRole('button', { name: 'Cambia' })).toBeVisible()
    await expect(page.getByText('Stai prenotando come')).toHaveCount(0)
    await expect(page.getByText('Email riconosciuta')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible()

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
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible()

    await row.getByRole('button', { name: 'Cambia' }).click()
    await expect(page.getByRole('heading', { name: 'Inizia da qui' })).toBeVisible()
    await expect(page.getByLabel('La tua email')).toBeVisible()
    await expect(page.locator('.identity-row')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toHaveCount(0)
    await expect(page.locator('.slot-button')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('banco_public_email'))).toBeNull()
  })
})
