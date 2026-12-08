import { expect, test } from '@playwright/test'
import { hasStaffCredentials, STAFF_EMAIL, STAFF_PASSWORD } from './support/env.js'

test.describe('Sessione staff', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test staff.'
  )

  test('rinnova l’access token scaduto senza costringere al login', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill(STAFF_EMAIL)
    await page.getByLabel('Password').fill(STAFF_PASSWORD)
    await page.getByRole('button', { name: 'Entra' }).click()
    await page.waitForURL('**/dashboard')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

    const refreshToken = await page.evaluate(() => localStorage.getItem('banco_refresh_token'))
    expect(refreshToken).toBeTruthy()

    // Simula un access token scaduto/non valido: al primo 401 l'interceptor
    // deve usare il refresh token e ripetere la richiesta.
    await page.evaluate(() => localStorage.setItem('banco_access_token', 'token-non-valido'))
    await page.reload()

    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page).toHaveURL(/\/dashboard$/)

    const accessToken = await page.evaluate(() => localStorage.getItem('banco_access_token'))
    expect(accessToken).toBeTruthy()
    expect(accessToken).not.toBe('token-non-valido')
  })

  test('il logout revoca la sessione e torna al login', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Email').fill(STAFF_EMAIL)
    await page.getByLabel('Password').fill(STAFF_PASSWORD)
    await page.getByRole('button', { name: 'Entra' }).click()
    await page.waitForURL('**/dashboard')

    await page.getByRole('button', { name: 'Esci' }).click()
    await page.waitForURL('**/login')

    const tokens = await page.evaluate(() => ({
      access: localStorage.getItem('banco_access_token'),
      refresh: localStorage.getItem('banco_refresh_token')
    }))
    expect(tokens).toEqual({ access: null, refresh: null })
    await expect(page.getByRole('button', { name: 'Entra' })).toBeVisible()
  })
})
