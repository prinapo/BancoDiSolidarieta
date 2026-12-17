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

function toItalianDate(isoDate) {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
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
    await page.goto('/distribuzione')
    await expect(page.locator('.distribution-date input')).toHaveValue(/\d{2}\/\d{2}\/\d{4}/)

    await expect(page.getByText('Assistiti', { exact: true })).toBeVisible()
    await expect(page.getByText('Ritirati Consegna')).toBeVisible()
    await expect(page.getByText('Mancanti', { exact: true })).toBeVisible()
    await expect(page.getByText('Prenotati')).toBeVisible()
    await expect(page.getByText('Consegnati')).toBeVisible()
    await expect(page.getByText('Non ritira')).toBeVisible()
    await expect(page.locator('.summary-row').first()).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Ricarica prenotazioni e associazioni' })
    ).toBeVisible()
    await expect(
      page.getByText('Prenotazioni del giorno e check-in del ritiro.')
    ).toHaveCount(0)

    // Sceglie un giorno con prenotazioni attive esposto dal link pubblico.
    const slotsResponse = await request.get(`${API_URL}/banco-api/public/slots`)
    expect(slotsResponse.ok()).toBeTruthy()
    const { days } = await slotsResponse.json()
    expect(Array.isArray(days)).toBeTruthy()
    expect(days.length).toBeGreaterThan(0)

    const bookedDay = days.find((day) => day.slots.some((slot) => slot.booked > 0))
    const targetDay = bookedDay || days[0]

    const dateInput = page.locator('.distribution-date input').first()
    const distributionResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/staff/distribution') &&
        response.status() === 200
    )
    await page.goto(`/distribuzione?date=${targetDay.date}`)
    await distributionResponse
    await expect(dateInput).toHaveValue(toItalianDate(targetDay.date))

    if (bookedDay) {
      await expect(page.locator('.booking-card').first()).toBeVisible()
      await expect(page.locator('.time-group__time').first()).toContainText(/\d{2}:\d{2}/)
      const firstBooking = page.locator('.booking-card').first()
      await expect(firstBooking.locator('.booking-family')).not.toBeEmpty()
      await expect(firstBooking).not.toContainText(/FAM-\d{3}/)

      await page.getByLabel('Solo da consegnare').check()
      await expect(
        page.locator('.booking-card').filter({ has: page.locator('.q-badge', { hasText: 'Consegnato' }) })
      ).toHaveCount(0)
      await page.getByLabel('Solo da consegnare').uncheck()

      await page.getByRole('button', { name: /Mancanti/ }).click()
      await expect(page.getByRole('button', { name: /Mancanti/ })).toHaveAttribute(
        'aria-pressed',
        'true'
      )
      await page.getByRole('button', { name: /Assistiti/ }).click()
      await expect(page.getByRole('button', { name: /Mancanti/ })).toHaveAttribute(
        'aria-pressed',
        'false'
      )
    }

    // Il giorno selezionato resta dopo un reload.
    const selectedDate = await dateInput.inputValue()
    await page.reload()
    await expect(page.locator('.distribution-date input')).toHaveValue(selectedDate)
  })

  test('distribuzione: data gg/mm/aaaa con etichetta separata e calendario', async ({ page }) => {
    await login(page)
    await page.goto('/distribuzione')

    const field = page.locator('.distribution-date')
    const input = field.locator('input')
    await expect(input).toHaveValue(/\d{2}\/\d{2}\/\d{4}/)

    // Regressione: l'etichetta flottante non deve coprire il valore.
    const layout = await field.evaluate((element) => {
      const label = element.querySelector('.q-field__label')
      const nativeInput = element.querySelector('input')
      const style = globalThis.getComputedStyle(nativeInput)
      return {
        labelBottom: label.getBoundingClientRect().bottom,
        textTop:
          nativeInput.getBoundingClientRect().top + Number.parseFloat(style.paddingTop)
      }
    })
    expect(layout.labelBottom).toBeLessThanOrEqual(layout.textTop + 6)

    await field.click()
    await expect(page.locator('.q-date')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.q-date')).toHaveCount(0)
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
    await expect(page.getByText('Tieni premuto un giorno per modificarlo.')).toBeVisible()
  })

  test('calendario: mese, eventi colorati e navigazione', async ({ page }) => {
    await login(page)
    await openSection(page, '/calendario', 'Calendario')

    await expect(page.getByText('Calendario del mese')).toBeVisible()
    await expect(page.getByText('Scarico camion').first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mese successivo' })).toBeVisible()

    const monthLabel = page.locator('.month-label')
    const before = await monthLabel.innerText()
    await page.getByRole('button', { name: 'Mese successivo' }).click()
    await expect(monthLabel).not.toHaveText(before)
    await page.getByRole('button', { name: 'Mese precedente' }).click()
    await expect(monthLabel).toHaveText(before)
  })

  test('calendario: pannello del giorno con click destro', async ({ page }) => {
    await login(page)
    await openSection(page, '/calendario', 'Calendario')

    const day = page
      .locator('.calendar-day')
      .filter({ has: page.locator('.calendar-day__dots') })
      .first()
    await expect(day).toBeVisible()
    await day.click({ button: 'right' })

    await expect(page.getByText('Crea o modifica gli elementi del giorno.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nuovo evento' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nuova eccezione' })).toBeVisible()
  })

  test('calendario: long press apre il pannello del giorno', async ({ page }) => {
    await login(page)
    await openSection(page, '/calendario', 'Calendario')

    const day = page
      .locator('.calendar-day')
      .filter({ has: page.locator('.calendar-day__dots') })
      .first()
    const box = await day.boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(650)
    await page.mouse.up()

    await expect(page.getByText('Crea o modifica gli elementi del giorno.')).toBeVisible()
  })

  test('distribuzione: data da URL e menu azioni prenotazione', async ({ page, request }) => {
    await login(page)

    const slotsResponse = await request.get(`${API_URL}/banco-api/public/slots`)
    expect(slotsResponse.ok()).toBeTruthy()
    const { days } = await slotsResponse.json()
    const targetDay = days.find((day) => day.slots.some((slot) => slot.booked > 0))
    test.skip(!targetDay, 'Nessuna prenotazione demo con posti occupati.')

    await page.goto(`/distribuzione?date=${targetDay.date}`)
    await page.waitForTimeout(600)
    await expect(page.locator('.distribution-date input')).toHaveValue(
      toItalianDate(targetDay.date)
    )

    const card = page
      .locator('.booking-card')
      .filter({ hasNotText: /Consegnato|Non ritira/ })
      .first()
    await expect(card).toBeVisible()
    await card.getByRole('button', { name: 'Altre azioni' }).click()
    await expect(page.getByText('Invia messaggio')).toBeVisible()
    await expect(page.getByText('Annulla prenotazione')).toBeVisible()
  })

  test('statistiche: pagina caricata e indicatori visibili', async ({ page }) => {
    await login(page)
    await openSection(page, '/statistiche', 'Statistiche')

    await expect(page.getByText('Altri indicatori')).toBeVisible()
    await expect(page.getByText('Da ricontattare').first()).toBeVisible()

    // Nessun banner di errore deve comparire.
    await expect(page.locator('.banco-error-banner')).toHaveCount(0)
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
