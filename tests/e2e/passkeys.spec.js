import { expect, test } from '@playwright/test'
import { hasStaffCredentials, STAFF_EMAIL, STAFF_PASSWORD } from './support/env.js'

/**
 * WebAuthn con autenticatore virtuale Chromium (CDP): nessun dato viene
 * inserito direttamente nel backend, la passkey viene creata e rimossa
 * passando dalla UI dell'app.
 */
async function addVirtualAuthenticator(page) {
  const client = await page.context().newCDPSession(page)
  await client.send('WebAuthn.enable')
  const { authenticatorId } = await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true
    }
  })
  return { client, authenticatorId }
}

async function loginWithPassword(page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(STAFF_EMAIL)
  await page.getByLabel('Password').fill(STAFF_PASSWORD)
  await page.getByRole('button', { name: 'Entra' }).click()
  await page.waitForURL('**/dashboard')
}

async function logout(page) {
  await page.getByRole('button', { name: 'Esci' }).click()
  await page.waitForURL('**/login')
}

/**
 * Rimuove solo passkey create da esecuzioni E2E precedenti (etichetta "E2E "),
 * senza toccare i dispositivi reali dell'account.
 */
async function removeStaleTestDevices(page) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const row = page.locator('.q-item').filter({ hasText: 'E2E ' }).first()
    if ((await row.count()) === 0) return
    await row.getByRole('button', { name: 'Rimuovi' }).click()
    await expect(page.getByText('Dispositivo rimosso.')).toBeVisible()
  }
}

test.describe('Accesso con passkey', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test staff.'
  )

  test('registra un dispositivo, entra con impronta e lo rimuove', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'L’autenticatore virtuale è disponibile solo su Chromium.')

    const label = `E2E ${Date.now()}`
    const { client, authenticatorId } = await addVirtualAuthenticator(page)

    try {
      await loginWithPassword(page)
      await page.locator('a[href="/sicurezza"]').first().click()
      await page.waitForURL('**/sicurezza')
      await expect(page.getByText('Sicurezza e accesso', { exact: true })).toBeVisible()
      await removeStaleTestDevices(page)

      await page.getByLabel('Nome del dispositivo (facoltativo)').fill(label)
      await page.getByRole('button', { name: 'Registra dispositivo' }).click()

      await expect(page.getByText('Dispositivo registrato. Ora puoi accedere con l’impronta.')).toBeVisible()
      await expect(page.getByText(label)).toBeVisible()

      await logout(page)
      await page.getByLabel('Email').fill(STAFF_EMAIL)
      await page.getByRole('button', { name: 'Accedi con impronta / Face ID' }).click()
      await page.waitForURL('**/dashboard')
      await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

      // Verifica che la sessione da passkey produca anche un refresh token.
      const refreshToken = await page.evaluate(() =>
        localStorage.getItem('banco_refresh_token')
      )
      expect(refreshToken).toBeTruthy()

      // Pulizia: rimuove solo la passkey creata da questo test.
      await page.locator('a[href="/sicurezza"]').first().click()
      await page.waitForURL('**/sicurezza')
      const row = page.locator('.q-item').filter({ hasText: label })
      await expect(row).toBeVisible()
      await row.getByRole('button', { name: 'Rimuovi' }).click()
      await expect(page.getByText('Dispositivo rimosso.')).toBeVisible()
      await expect(page.getByText(label)).toHaveCount(0)
    } finally {
      await client.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId })
    }
  })
})
