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

test.describe('Prenotazione pubblica', () => {
  test.afterEach(async ({ request }) => {
    await cancelLeftoverBooking(request, createdEmail)
    createdEmail = ''
  })

  test('mostra giorni e slot disponibili', async ({ page }) => {
    await page.goto('/prenota')

    await expect(
      page.getByRole('heading', { name: 'BancoDiSolidarieta', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Prenota il ritiro del pacco')).toBeVisible()
    await expect(page.getByText('Prototipo con dati dimostrativi')).toBeVisible()

    await expect(page.getByRole('heading', { name: 'Scegli il giorno' })).toBeVisible()

    const days = page.locator('.day-btn')
    await expect(days.first()).toBeVisible()
    expect(await days.count()).toBeGreaterThan(0)

    // Almeno un giorno deve essere selezionato e avere slot prenotabili.
    await expect(page.locator('.day-btn[aria-pressed="true"]')).toHaveCount(1)

    await expect(page.getByRole('heading', { name: "Scegli l'orario" })).toBeVisible()
    const availableSlots = page.locator('.slot-button:not([disabled])')
    await expect(availableSlots.first()).toBeVisible()
    expect(await availableSlots.count()).toBeGreaterThan(0)

    // Gli slot pieni devono essere disabilitati e mostrare lo stato "Pieno".
    const fullSlots = page.locator('.slot-button[disabled]')
    const fullCount = await fullSlots.count()
    if (fullCount > 0) {
      await expect(fullSlots.first()).toContainText('Pieno')
    }
  })

  test('prenota con email nuova e poi annulla', async ({ page }) => {
    const email = `e2e.public.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
    createdEmail = email

    await page.goto('/prenota')

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()

    // Email non censita: la UI chiede il codice assistito.
    await expect(
      page.getByText('Email non ancora registrata: inserisci il codice assistito.')
    ).toBeVisible()
    await page.getByLabel('Codice assistito').fill('FAM-008')

    // Seleziona esplicitamente il primo giorno e il primo slot libero.
    await page.locator('.day-btn').first().click()
    const firstSlot = page.locator('.slot-button:not([disabled])').first()
    await expect(firstSlot).toBeVisible()
    const slotTime = (await firstSlot.innerText()).split('\n')[0].trim()

    await firstSlot.click()

    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('FAM-008')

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
    await expect(activeBooking).toContainText('FAM-008')
    await expect(activeBooking).toContainText(slotTime)

    // Annulla dal link pubblico.
    await activeBooking.getByRole('button', { name: 'Annulla prenotazione' }).click()

    const cancelDialog = page.getByRole('dialog', { name: 'Annullare la prenotazione?' })
    await expect(cancelDialog).toBeVisible()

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
