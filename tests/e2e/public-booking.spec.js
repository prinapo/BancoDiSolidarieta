import { expect, test } from '@playwright/test'
import { API_URL } from './support/env.js'

// Email usa-e-getta: nessun dato reale. Il cleanup in afterEach annulla
// l'eventuale prenotazione rimasta attiva se il test si interrompe.
let createdEmail = ''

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
  test('espone il link di accesso staff dalla home', async ({ page }) => {
    await page.goto('/prenota')

    const staffLink = page.getByRole('link', { name: 'Accesso staff' })
    await expect(staffLink).toBeVisible()

    await staffLink.click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entra' })).toBeVisible()
  })

  test.afterEach(async ({ request }) => {
    await cancelLeftoverBooking(request, createdEmail)
    createdEmail = ''
  })

  test('mostra giorni e slot disponibili', async ({ page }) => {
    await page.goto('/prenota')

    await expect(
      page.getByRole('heading', { name: 'Banco di Solidarietà', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Prenota il ritiro del pacco')).toBeVisible()
    await expect(page.getByText('Prototipo con dati dimostrativi')).toBeVisible()

    await expect(page.getByRole('heading', { name: 'Calendario', exact: true })).toBeVisible()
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

  test('prenota con email nuova e poi annulla', async ({ page }) => {
    const email = `e2e.public.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
    createdEmail = email

    await page.goto('/prenota')

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()

    // Email non censita: la UI permette di lasciare vuoto e associare al ritiro.
    await expect(page.locator('#app').getByText(/Email non ancora registrata/).first()).toBeVisible()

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
})
