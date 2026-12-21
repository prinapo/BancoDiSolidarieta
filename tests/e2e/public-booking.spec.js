import { expect, test } from '@playwright/test'
import { API_URL, hasStaffCredentials } from './support/env.js'
import {
  activeFocus,
  expectNoLayoutOverflow,
  monthISOFor,
  monthLabelFor,
  romeTodayISO,
  uniquePublicEmail
} from './support/public.js'
import { createFixtureEvent, deleteFixtureEvent } from './support/eventsFixture.js'

// Email usa-e-getta: nessun dato reale. Il cleanup in afterEach annulla
// l'eventuale prenotazione rimasta attiva se il test si interrompe.
let createdEmail = ''
let fixtureEventIds = []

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
    for (const eventId of fixtureEventIds) {
      await deleteFixtureEvent(request, eventId)
    }
    fixtureEventIds = []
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

  test('cliccando un giorno con un evento mostra il blocco evento', async ({ page, request }) => {
    // Fixture temporanea e deterministica: i dati demo locali non hanno eventi
    // nel mese corrente. Senza credenziali staff resta il comportamento
    // originale sul solo dataset demo (nessun indebolimento).
    if (hasStaffCredentials) {
      const fixture = await createFixtureEvent(request)
      fixtureEventIds.push(fixture.id)
    }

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
    const month = romeTodayISO().slice(0, 7)
    const readCalendar = async () => {
      const response = await request.get(
        `${API_URL}/banco-api/public/calendar?month=${encodeURIComponent(month)}`
      )
      expect(response.ok()).toBeTruthy()
      return response.json()
    }

    let payload = await readCalendar()
    let day = payload.days.find(
      (item) => item.slots?.length && item.events?.length && item.date.startsWith(month)
    )

    // Se il dataset demo non ha un giorno con consegna ed evento, crea una
    // fixture temporanea su un giorno con consegne (solo con credenziali staff).
    if (!day && hasStaffCredentials) {
      const slotDay = payload.days.find(
        (item) => item.date >= payload.today && item.slots?.length
      )
      if (slotDay) {
        const fixture = await createFixtureEvent(request, { date: slotDay.date })
        fixtureEventIds.push(fixture.id)
        payload = await readCalendar()
        day = payload.days.find(
          (item) => item.slots?.length && item.events?.length && item.date.startsWith(month)
        )
      }
    }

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

  for (const viewport of [
    { name: 'desktop', width: 1280, height: 900 },
    { name: 'mobile 360px', width: 360, height: 800 }
  ]) {
    for (const theme of ['light', 'dark']) {
      const themeLabel = theme === 'dark' ? 'tema scuro' : 'tema chiaro'
      test(`prenota con email nuova e poi annulla (${viewport.name}, ${themeLabel})`, async ({ page }) => {
        const errors = []
        page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(`console: ${message.text()}`)
        })

        await page.setViewportSize({ width: viewport.width, height: viewport.height })
        // Scelta esplicita persistita in banco_theme; il color-scheme di
        // sistema è opposto per verificare che la preferenza salvata prevalga.
        await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' })
        await page.addInitScript((value) => {
          localStorage.setItem('banco_theme', value)
        }, theme)

        const email = uniquePublicEmail('e2e.public')
        createdEmail = email

        await page.goto('/prenota')

        await expect(page.locator('body')).toHaveClass(
          theme === 'dark' ? /body--dark/ : /body--light/
        )
        await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
          'content',
          theme === 'dark' ? '#f08a4b' : '#c24b10'
        )
        await expectNoLayoutOverflow(page, `layout iniziale ${viewport.name} ${themeLabel}`)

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

        const dayBox = await page.locator('.public-calendar-day--bookable').first().boundingBox()
        expect(dayBox.width).toBeGreaterThanOrEqual(44)
        expect(dayBox.height).toBeGreaterThanOrEqual(44)
        const slotBox = await firstSlot.boundingBox()
        expect(slotBox.width).toBeGreaterThanOrEqual(44)
        expect(slotBox.height).toBeGreaterThanOrEqual(48)
        await expectNoLayoutOverflow(page, `slot ${viewport.name} ${themeLabel}`)

        await firstSlot.click()

        const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
        await expect(dialog).toBeVisible()
        await expect(dialog).not.toContainText(/FAM-\d{3}/)
        await expect(dialog).toContainText('Famiglia da associare al ritiro')
        if (viewport.width < 600) {
          await expect
            .poll(async () => {
              const box = await page.locator('.entity-dialog-card').boundingBox()
              return box ? Math.round(box.width) : 0
            })
            .toBeGreaterThanOrEqual(viewport.width - 1)
          await expect
            .poll(async () => {
              const box = await page.locator('.entity-dialog-card').boundingBox()
              return box ? Math.round(box.height) : 0
            })
            .toBeGreaterThanOrEqual(viewport.height - 1)
        }
        await expectNoLayoutOverflow(page, `dialogo conferma ${viewport.name} ${themeLabel}`)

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
        await expect(
          page.locator('[role="status"]').filter({ hasText: /attiva/i }).first()
        ).toBeVisible()
        await expect(page.getByRole('button', { name: 'Chiudi messaggio' })).toBeVisible()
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
        expect(errors).toEqual([])
      })
    }
  }

  test('a 360px in tema scuro rispetta target, contenitore, dialogo ed Esc', async ({ page }) => {
    const email = `e2e.public.mobile.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.org`
    const errors = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })

    await page.setViewportSize({ width: 360, height: 800 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.addInitScript(() => localStorage.removeItem('banco_theme'))
    await page.goto('/prenota')
    await page.waitForSelector('.public-calendar-day--bookable')

    await expect(page.locator('body')).toHaveClass(/body--dark/)
    await expect(page.locator('.public-hero')).toHaveClass(/banco-hero/)
    expect(
      await page.locator('main.public-container').evaluate((el) => getComputedStyle(el).maxWidth)
    ).toBe('560px')
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
      )
    ).toBe(true)

    const selected = page.locator('.public-calendar-day[aria-pressed="true"]')
    await expect(selected).toHaveCount(1)
    await expect(selected.locator('.calendar-day__check')).toBeVisible()

    const dayBox = await page.locator('.public-calendar-day--bookable').first().boundingBox()
    expect(dayBox.width).toBeGreaterThanOrEqual(44)
    expect(dayBox.height).toBeGreaterThanOrEqual(44)

    await page.getByLabel('La tua email').fill(email)
    await page.getByRole('button', { name: 'Continua' }).click()
    await expect(page.locator('#app').getByText(/Email non ancora registrata/).first()).toBeVisible()

    const slot = page.locator('.slot-button:not([disabled])').first()
    await expect(slot).toBeVisible()
    const slotBox = await slot.boundingBox()
    expect(slotBox.width).toBeGreaterThanOrEqual(44)
    expect(slotBox.height).toBeGreaterThanOrEqual(48)
    await slot.click()

    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expect
      .poll(async () => {
        const box = await page.locator('.entity-dialog-card').boundingBox()
        return box ? Math.round(box.width) : 0
      })
      .toBeGreaterThanOrEqual(359)
    await expect
      .poll(async () => {
        const box = await page.locator('.entity-dialog-card').boundingBox()
        return box ? Math.round(box.height) : 0
      })
      .toBeGreaterThanOrEqual(799)
    await expect(page.locator('.dialog-footer')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(slot).toBeFocused()
    expect(errors).toEqual([])
  })

  test('segue prefers-color-scheme e la preferenza salvata sul pilota pubblico', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/prenota')
    await page.waitForSelector('.public-calendar-day--bookable')

    await expect(page.locator('body')).toHaveClass(/body--light/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#c24b10'
    )

    await page.emulateMedia({ colorScheme: 'dark' })
    await expect(page.locator('body')).toHaveClass(/body--dark/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#f08a4b'
    )

    // La scelta esplicita salvata prevale sul sistema anche dopo il reload.
    await page.evaluate(() => localStorage.setItem('banco_theme', 'light'))
    await page.reload()
    await page.waitForSelector('.public-calendar-day--bookable')
    await expect(page.locator('body')).toHaveClass(/body--light/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#c24b10'
    )
  })

  test('navigazione completa da tastiera con focus visibile e ordine logico', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })

    const today = romeTodayISO()
    const currentMonth = monthLabelFor(today, 0)
    const nextMonth = monthLabelFor(today, 1)
    const currentMonthKey = monthISOFor(today, 0)
    const nextMonthKey = monthISOFor(today, 1)
    const email = uniquePublicEmail('e2e.kbd')
    createdEmail = email

    await page.goto('/prenota')
    await page.waitForSelector('.public-calendar-day--bookable')

    // Ordine di tabulazione iniziale.
    const sequence = []
    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Tab')
      const focus = await activeFocus(page)
      expect(
        focus?.hasVisibleFocus,
        `focus non visibile al tab ${index + 1}: ${focus?.tagAndClass}`
      ).toBe(true)
      sequence.push(focus)
    }

    expect(sequence[0].name).toBe('Accesso staff')
    expect(sequence[1].tag).toBe('INPUT')
    expect(sequence[1].name).toBe('La tua email')
    expect(sequence[2].name).toMatch(/Continua/)
    expect(sequence[3].name).toBe('Oggi')
    expect(sequence[4].name).toBe('Mese precedente')
    expect(sequence[5].name).toBe('Mese successivo')
    expect(sequence[6].tag).toBe('BUTTON')
    expect(sequence[6].name).toMatch(/\d{4}/)
    expect(sequence[7].name).toMatch(/\d{4}/)

    // Shift+Tab torna indietro nell'ordine logico.
    await page.keyboard.press('Shift+Tab')
    expect((await activeFocus(page)).name).toMatch(/\d{4}/)

    // Navigazione tra i mesi con Invio.
    await page.getByRole('button', { name: 'Mese successivo' }).focus()
    const nextMonthResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/public/calendar') &&
        response.url().includes(`month=${nextMonthKey}`)
    )
    await page.keyboard.press('Enter')
    await nextMonthResponse
    await expect(page.locator('.month-label')).toHaveText(nextMonth)

    await page.getByRole('button', { name: 'Mese precedente' }).focus()
    const currentMonthResponse = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/public/calendar') &&
        response.url().includes(`month=${currentMonthKey}`)
    )
    await page.keyboard.press('Enter')
    await currentMonthResponse
    await expect(page.locator('.month-label')).toHaveText(currentMonth)
    await expect(page.locator('.public-calendar-day--bookable').first()).toBeVisible()

    // Email e invio con tastiera.
    await page.getByLabel('La tua email').focus()
    await page.keyboard.type(email)
    await page.keyboard.press('Enter')
    await expect(page.locator('#app').getByText(/Email non ancora registrata/).first()).toBeVisible()
    await expect(page.locator('.slot-button:not([disabled])').first()).toBeVisible()

    // Dall'input email si prosegue con Tab fino agli slot, tutti con focus visibile.
    let reachedSlot = null
    for (let step = 0; step < 80; step += 1) {
      await page.keyboard.press('Tab')
      const focus = await activeFocus(page)
      expect(
        focus?.hasVisibleFocus,
        `focus non visibile durante il tab ${step + 1}: ${focus?.tagAndClass}`
      ).toBe(true)
      if (/disponibile$/.test(focus?.name || '')) {
        reachedSlot = focus
        break
      }
    }
    expect(reachedSlot, 'slot raggiungibile da tastiera').not.toBeNull()

    // Invio sullo slot: dialogo con focus gestito e azioni raggiungibili da tastiera.
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expect
      .poll(async () => {
        const focus = await activeFocus(page)
        return Boolean(focus?.inDialog && focus?.hasVisibleFocus)
      })
      .toBe(true)

    await page.keyboard.press('Tab')
    let focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Indietro/)
    expect(focus.hasVisibleFocus).toBe(true)

    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Conferma prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    // Tab dall'ultima azione rientra dalla prima: nessun focus su body.
    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Indietro/)
    expect(focus.hasVisibleFocus).toBe(true)

    // Shift+Tab dal primo controllo torna all'ultima azione del dialogo.
    await page.keyboard.press('Shift+Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Conferma prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    const bookingPromise = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/public/bookings') &&
        response.request().method() === 'POST'
    )
    await page.keyboard.press('Enter')
    const bookingResult = await bookingPromise
    expect([200, 201]).toContain(bookingResult.status())

    // Dopo la conferma il focus va al messaggio di esito (role=status).
    await expect(page.getByRole('heading', { name: 'La tua prenotazione' })).toBeVisible()
    await expect
      .poll(async () => {
        const current = await activeFocus(page)
        return Boolean(current?.role === 'status' && current?.hasVisibleFocus)
      })
      .toBe(true)

    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.name).toBe('Chiudi messaggio')
    expect(focus.hasVisibleFocus).toBe(true)

    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.name).toMatch(/Annulla prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    // Dialogo di annullamento: focus gestito e azioni raggiungibili da tastiera.
    await page.keyboard.press('Enter')
    const cancelDialog = page.getByRole('dialog', { name: 'Annullare la prenotazione?' })
    await expect(cancelDialog).toBeVisible()
    await expect.poll(async () => (await activeFocus(page))?.inDialog).toBe(true)

    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Mantieni prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Annulla prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    // Anche nel dialogo di annullamento Tab e Shift+Tab restano intrappolati.
    await page.keyboard.press('Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Mantieni prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    await page.keyboard.press('Shift+Tab')
    focus = await activeFocus(page)
    expect(focus.tag).not.toBe('BODY')
    expect(focus.inDialog).toBe(true)
    expect(focus.name).toMatch(/Annulla prenotazione/)
    expect(focus.hasVisibleFocus).toBe(true)

    const cancelPromise = page.waitForResponse(
      (response) =>
        response.url().includes('/banco-api/public/bookings/cancel') &&
        response.request().method() === 'POST'
    )
    await page.keyboard.press('Enter')
    expect((await cancelPromise).status()).toBe(200)
    await expect(
      page.locator('[role="status"]').filter({ hasText: /Prenotazione annullata/ })
    ).toBeVisible()
    await expect(page.locator('.active-booking')).toHaveCount(0)

    createdEmail = ''
    expect(errors).toEqual([])
  })

  test('espone ruoli status/alert e nomi accessibili dei controlli', async ({ page }) => {
    const slotsPattern = /\/banco-api\/public\/slots/
    let failSlots = true
    await page.route(slotsPattern, async (route) => {
      if (failSlots) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ errors: [{ message: 'Errore simulato E2E' }] })
        })
        return
      }
      await route.continue()
    })

    await page.goto('/prenota')

    const alertBanner = page
      .getByRole('alert')
      .filter({ hasText: 'Non riusciamo a caricare gli appuntamenti' })
    await expect(alertBanner).toBeVisible()
    await expect(alertBanner).toContainText('Errore simulato E2E')
    const retry = alertBanner.getByRole('button', { name: 'Riprova' })
    await expect(retry).toBeVisible()

    failSlots = false
    await retry.click()
    await expect(page.locator('.public-calendar-day--bookable').first()).toBeVisible()
    await expect(alertBanner).toHaveCount(0)

    await expect(
      page.getByRole('status').filter({ hasText: 'Prototipo con dati dimostrativi' })
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Accesso staff' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'La tua email' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continua' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Oggi' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mese precedente' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Mese successivo' })).toBeVisible()

    const selectedDay = page.locator('.public-calendar-day[aria-pressed="true"]')
    await expect(selectedDay).toHaveCount(1)
    await expect(selectedDay).toHaveAttribute('aria-pressed', 'true')
    await expect(selectedDay).toHaveAttribute('aria-label', /consegne/)
    await expect(selectedDay.locator('.calendar-day__check')).toBeVisible()

    await ensureBookingView(page)
    const availableSlot = page.getByRole('button', { name: /^\d{2}:\d{2}, disponibile$/ })
    await expect(availableSlot.first()).toBeVisible()
    const fullSlot = page.getByRole('button', { name: /^\d{2}:\d{2}, non disponibile$/ })
    if (await fullSlot.count()) {
      await expect(fullSlot.first()).toBeDisabled()
    }

    await page.getByLabel('La tua email').fill('e2e.a11y.public@example.org')
    await page.getByRole('button', { name: 'Continua' }).click()
    await expect(page.locator('#app').getByText(/Email non ancora registrata/).first()).toBeVisible()
    await page.locator('.public-calendar-day--bookable').first().click()
    await ensureBookingView(page)
    await availableSlot.first().click()

    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Indietro' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Conferma prenotazione' })).toBeVisible()
    await expect(
      dialog.getByRole('heading', { name: 'Conferma la prenotazione', level: 2 })
    ).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('zoom 200% e testo al 200% senza scroll orizzontale né contenuti tagliati', async ({ page }) => {
    // Desktop 1280px a zoom 200%: layout equivalente a 640px CSS.
    await page.setViewportSize({ width: 640, height: 450 })
    await page.goto('/prenota')
    await page.waitForSelector('.public-calendar-day--bookable')

    await expectNoLayoutOverflow(page, 'desktop a zoom 200%')
    await expect(
      page.getByRole('heading', { name: 'Banco di Solidarietà', exact: true })
    ).toBeVisible()
    await expect(page.locator('.public-calendar-card')).toBeVisible()
    await expect(page.locator('.public-footer')).toBeVisible()

    await page.getByLabel('La tua email').fill(uniquePublicEmail('e2e.zoom'))
    await page.getByRole('button', { name: 'Continua' }).click()
    await expect(page.locator('#app').getByText(/Email non ancora registrata/).first()).toBeVisible()
    await page.locator('.public-calendar-day--bookable').first().click()
    await ensureBookingView(page)
    await page.locator('.slot-button:not([disabled])').first().click()

    const dialog = page.getByRole('dialog', { name: 'Conferma la prenotazione' })
    await expect(dialog).toBeVisible()
    await expectNoLayoutOverflow(page, 'dialogo a zoom 200%')

    const dialogBox = await page.locator('.entity-dialog-card').boundingBox()
    expect(dialogBox.x).toBeGreaterThanOrEqual(0)
    expect(dialogBox.x + dialogBox.width).toBeLessThanOrEqual(641)
    const confirmButton = dialog.getByRole('button', { name: 'Conferma prenotazione' })
    await expect(confirmButton).toBeVisible()
    const confirmBox = await confirmButton.boundingBox()
    expect(confirmBox.x).toBeGreaterThanOrEqual(0)
    expect(confirmBox.x + confirmBox.width).toBeLessThanOrEqual(641)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    // Mobile 360px con testo scalato al 200%.
    await page.setViewportSize({ width: 360, height: 800 })
    await page.evaluate(() => localStorage.removeItem('banco_public_email'))
    await page.reload()
    await page.waitForSelector('.public-calendar-day--bookable')
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })

    await expectNoLayoutOverflow(page, 'mobile 360px con testo al 200%')
    const bodyFontSize = await page
      .locator('.public-body')
      .first()
      .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))
    expect(bodyFontSize).toBeGreaterThanOrEqual(28)

    await page.locator('.public-calendar-day--bookable').first().click()
    await ensureBookingView(page)
    await expect(page.locator('.slot-button:not([disabled])').first()).toBeVisible()
    await expectNoLayoutOverflow(page, 'mobile 360px testo 200% dopo selezione')
  })

  test('rispetta prefers-reduced-motion: reduce', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.addInitScript(() => {
      window.__scrollIntoViewCalls = []
      const original = Element.prototype.scrollIntoView
      Element.prototype.scrollIntoView = function patchedScrollIntoView(options) {
        window.__scrollIntoViewCalls.push(
          typeof options === 'object' && options !== null
            ? options.behavior || ''
            : options || ''
        )
        return original.apply(this, arguments)
      }
    })

    await page.goto('/prenota')
    await page.waitForSelector('.public-calendar-day--bookable')

    expect(
      await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ).toBe(true)

    const motion = await page.evaluate(() => {
      const day = document.querySelector('.public-calendar-day--bookable')
      return {
        animationDuration: day ? getComputedStyle(day).animationDuration : null,
        transitionDuration: day ? getComputedStyle(day).transitionDuration : null,
        scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior
      }
    })
    expect(Number.parseFloat(motion.animationDuration)).toBeLessThanOrEqual(0.001)
    expect(Number.parseFloat(motion.transitionDuration)).toBeLessThanOrEqual(0.001)
    expect(motion.scrollBehavior).toBe('auto')

    await page.locator('.public-calendar-day--bookable').first().click()
    await expect(page.locator('.slot-button:not([disabled])').first()).toBeVisible()

    const scrollCalls = await page.evaluate(() => window.__scrollIntoViewCalls)
    expect(scrollCalls).toContain('auto')
    expect(scrollCalls).not.toContain('smooth')
  })
})
