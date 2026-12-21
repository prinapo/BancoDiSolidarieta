import { expect, test } from '@playwright/test'
import { hasStaffCredentials, STAFF_EMAIL, STAFF_PASSWORD } from './support/env.js'

async function login(page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(STAFF_EMAIL)
  await page.getByLabel('Password').fill(STAFF_PASSWORD)
  await page.getByRole('button', { name: 'Entra' }).click()
  await page.waitForURL('**/dashboard')
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}

async function expectTheme(page, theme) {
  const body = page.locator('body')
  if (theme === 'dark') {
    await expect(body).toHaveClass(/body--dark/)
    await expect(body).not.toHaveClass(/body--light/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#f08a4b'
    )
  } else {
    await expect(body).toHaveClass(/body--light/)
    await expect(body).not.toHaveClass(/body--dark/)
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#c24b10'
    )
  }
}

test.describe('Tema chiaro e scuro', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test tema.'
  )

  test('segue il sistema, salva la scelta e la mantiene al logout', async ({ page }) => {
    const errors = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`)
    })

    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/login')
    await page.evaluate(() => localStorage.removeItem('banco_theme'))
    await page.reload()

    // All'avvio, senza preferenza salvata, segue prefers-color-scheme.
    await expectTheme(page, 'dark')

    await login(page)
    await page.goto('/impostazioni')
    await expect(page.getByRole('heading', { name: 'Impostazioni', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sistema', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Scelta esplicita Chiaro: cambia subito e sopravvive al reload.
    await page.getByRole('button', { name: 'Chiaro', exact: true }).click()
    await expectTheme(page, 'light')
    expect(await page.evaluate(() => localStorage.getItem('banco_theme'))).toBe('light')
    await page.reload()
    await expectTheme(page, 'light')
    await expect(page.getByRole('button', { name: 'Chiaro', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    // Scelta Scuro: persistita e selezionabile anche da tastiera.
    await page.getByRole('button', { name: 'Scuro', exact: true }).click()
    await expectTheme(page, 'dark')
    expect(await page.evaluate(() => localStorage.getItem('banco_theme'))).toBe('dark')
    await page.reload()
    await expectTheme(page, 'dark')

    // Tema Sistema: segue i cambi di prefers-color-scheme senza ricaricare.
    await page.getByRole('button', { name: 'Sistema', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'Sistema', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(await page.evaluate(() => localStorage.getItem('banco_theme'))).toBe('system')
    await expectTheme(page, 'dark')
    await page.emulateMedia({ colorScheme: 'light' })
    await expectTheme(page, 'light')
    await page.emulateMedia({ colorScheme: 'dark' })
    await expectTheme(page, 'dark')

    // La preferenza non fa parte della sessione: il logout non la cancella.
    await page.getByRole('button', { name: 'Scuro', exact: true }).click()
    await expectTheme(page, 'dark')
    await page.getByRole('button', { name: 'Esci' }).click()
    await page.waitForURL('**/login')
    await expectTheme(page, 'dark')
    expect(await page.evaluate(() => localStorage.getItem('banco_theme'))).toBe('dark')
    await page.reload()
    await expectTheme(page, 'dark')

    expect(errors).toEqual([])
  })
})
