import { expect, test } from '@playwright/test'
import {
  API_URL,
  hasStaffCredentials,
  STAFF_EMAIL,
  STAFF_PASSWORD
} from './support/env.js'

async function login(page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(STAFF_EMAIL)
  await page.getByLabel('Password').fill(STAFF_PASSWORD)
  await page.getByRole('button', { name: 'Entra' }).click()
  await page.waitForURL('**/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}

async function openSection(page, href, heading) {
  await page.locator(`a[href="${href}"]`).first().click()
  await page.waitForURL(`**${href}`)
  await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
}

test.describe('Area staff', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test staff.'
  )

  test('login, dashboard e sessione dopo reload', async ({ page }) => {
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))

    await login(page)

    await expect(
      page.getByText('Ecco la situazione della prossima distribuzione.')
    ).toBeVisible()
    await expect(page.locator('.stat-card')).toHaveCount(4)

    const values = page.locator('.stat-card__value')
    await expect(values).toHaveCount(4)
    for (let index = 0; index < 4; index += 1) {
      await expect(values.nth(index)).not.toHaveText('')
      await expect(values.nth(index)).not.toHaveText('—')
    }

    const token = await page.evaluate(() => localStorage.getItem('banco_access_token'))
    expect(token).toBeTruthy()

    // La sessione deve sopravvivere a un refresh completo della pagina.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page.locator('.stat-card')).toHaveCount(4)
    expect(pageErrors).toEqual([])
  })

  test('distribuzione: elenco e contatori del giorno', async ({ page, request }) => {
    await login(page)
    await openSection(page, '/distribuzione', 'Distribuzione')

    await expect(page.getByText('Prenotati')).toBeVisible()
    await expect(page.getByText('Consegnati')).toBeVisible()
    await expect(page.getByText('Non venuti')).toBeVisible()

    // Sceglie un giorno con prenotazioni attive esposto dal link pubblico.
    const slotsResponse = await request.get(`${API_URL}/banco-api/public/slots`)
    expect(slotsResponse.ok()).toBeTruthy()
    const { days } = await slotsResponse.json()
    expect(Array.isArray(days)).toBeTruthy()
    expect(days.length).toBeGreaterThan(0)

    const targetDay =
      days.find((day) => day.slots.some((slot) => slot.booked > 0)) || days[0]

    const dateInput = page.locator('input[type="date"]').first()
    const distributionResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/staff/distribution') &&
        response.status() === 200
    )
    await dateInput.fill(targetDay.date)
    await dateInput.blur()
    await distributionResponse

    await expect(page.locator('.booking-card').first()).toBeVisible()
    const firstBooking = page.locator('.booking-card').first()
    await expect(firstBooking).toContainText(/FAM-\d{3}/)
    await expect(firstBooking).toContainText(/\d{2}:\d{2}/)
  })

  test('assistiti: elenco, ricerca e dettaglio', async ({ page }) => {
    await login(page)
    await openSection(page, '/assistiti', 'Assistiti')

    await expect(page.getByText(/\d+ di \d+ assistiti/)).toBeVisible()
    expect(await page.locator('.assistito-card').count()).toBeGreaterThan(0)
    await expect(page.getByText('Famiglia Rossi').first()).toBeVisible()
    await expect(page.getByText('Codice FAM-001')).toBeVisible()

    // Filtro di ricerca.
    await page.getByLabel('Cerca assistiti').fill('Rossi')
    await expect(page.getByText('Famiglia Rossi').first()).toBeVisible()
    await expect(page.getByText('Famiglia Bianchi')).toHaveCount(0)

    // Dettaglio assistito.
    await page.locator('.assistito-card').first().click()
    const detail = page.locator('.detail-card')
    await expect(detail).toBeVisible()
    await expect(detail).toContainText('Codice FAM-001')
    await expect(detail).toContainText('Prenotazioni recenti')
    await expect(detail).toContainText('Consegne recenti')

    await detail.getByRole('button', { name: 'Chiudi dettaglio' }).click()
    await expect(detail).toHaveCount(0)
  })

  test('calendario: aperture, eccezioni e link pubblico', async ({ page }) => {
    await login(page)
    await openSection(page, '/calendario', 'Calendario')

    await expect(
      page.getByRole('heading', { name: 'Aperture ricorrenti', exact: true })
    ).toBeVisible()
    await expect(page.getByText('Apertura ordinaria').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Eccezioni', exact: true })).toBeVisible()
    expect(await page.locator('.eccezione-row').count()).toBeGreaterThan(0)
    await expect(page.getByText('Straordinaria').first()).toBeVisible()

    await expect(page.getByLabel('Link prenotazioni')).toHaveValue(/\/prenota$/)
    await expect(page.getByRole('button', { name: 'Crea regola' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Nuova eccezione' })).toBeVisible()
  })

  test('statistiche: pagina caricata e indicatori visibili', async ({ page }) => {
    await login(page)
    await openSection(page, '/statistiche', 'Statistiche')

    await expect(page.getByText('Altri indicatori')).toBeVisible()
    await expect(page.getByText('Da ricontattare').first()).toBeVisible()

    // Nessun banner di errore deve comparire.
    await expect(page.locator('.bg-red-1')).toHaveCount(0)
  })

  test(
    "calendario: mostra i giorni della settimana dell'apertura",
    {
      annotation: {
        type: 'bug',
        description:
          'normalizeDays/parseRRule non leggono i giorni numerici CSV ("2,3") restituiti da banco-api: la UI mostra "Nessun giorno".'
      }
    },
    async ({ page }) => {
      await login(page)
      await openSection(page, '/calendario', 'Calendario')

      const row = page.locator('.apertura-row').filter({ hasText: 'Apertura ordinaria' })
      await expect(row).toBeVisible()
      await expect(row).toContainText('Mar')
      await expect(row).toContainText('Mer')
    }
  )

  test(
    'statistiche: mostra i contatori principali e i grafici',
    {
      annotation: {
        type: 'bug',
        description:
          'normalizeStats non legge la risposta annidata di /staff/stats (assistiti.per_stato.attivo, consegne.per_esito.consegnato): restano solo "Da ricontattare" e gli "Altri indicatori".'
      }
    },
    async ({ page }) => {
      await login(page)
      await openSection(page, '/statistiche', 'Statistiche')

      await expect(page.getByText('Assistiti attivi').first()).toBeVisible()
      await expect(page.getByText('Assistiti per stato')).toBeVisible()
      await expect(page.getByText('Esiti delle distribuzioni')).toBeVisible()
    }
  )
})
