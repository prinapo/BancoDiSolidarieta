import { expect, test } from '@playwright/test'
import {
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

test.describe('Livelli e nuove pagine staff', () => {
  test.skip(
    !hasStaffCredentials,
    'Imposta E2E_STAFF_PASSWORD (o ADMIN_PASSWORD nel .env) per eseguire i test staff.'
  )

  test('admin: badge livello e voci menu', async ({ page }) => {
    await login(page)

    await expect(page.getByText('Amministratore', { exact: true })).toBeVisible()

    const drawer = page.locator('.q-drawer')
    await expect(drawer.getByText('Volontari', { exact: true })).toBeVisible()
    await expect(drawer.getByText('Utenti', { exact: true })).toBeVisible()
    await expect(drawer.getByText('Assegnazioni', { exact: true })).toBeVisible()
  })

  test('volontari: elenco, ricerca e dialog senza email obbligatoria', async ({ page }) => {
    await login(page)
    await page.goto('/volontari')
    await expect(page.getByRole('heading', { name: 'Volontari', exact: true })).toBeVisible()
    await expect(page.getByText(/\d+ di \d+ volontari/)).toBeVisible()

    await page.getByRole('button', { name: 'Aggiungi volontario' }).first().click()
    await expect(page.getByText('Nuovo volontario')).toBeVisible()
    await expect(page.getByLabel('Email (opzionale)')).toBeVisible()
    await expect(page.getByText('Può essere vuota: il volontario resta valido.')).toBeVisible()
    await page.getByRole('button', { name: 'Annulla' }).click()
    await expect(page.getByText('Nuovo volontario')).toHaveCount(0)
  })

  test('utenti: elenco e dialog creazione con password generata', async ({ page }) => {
    await login(page)
    await page.goto('/utenti')
    await expect(page.getByRole('heading', { name: 'Utenti', exact: true })).toBeVisible()
    await expect(page.getByText(/\d+ di \d+ utenti/)).toBeVisible()

    await page.getByRole('button', { name: 'Crea account' }).first().click()
    await expect(page.getByText('Crea account').last()).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Password temporanea' })).not.toHaveValue('')
    await expect(page.getByLabel('Livello iniziale')).toBeVisible()
    await page.getByRole('button', { name: 'Annulla' }).click()
  })

  test('assegnazioni: ricerca famiglie e volontari', async ({ page }) => {
    await login(page)
    await page.goto('/assegnazioni')
    await expect(page.getByRole('heading', { name: 'Assegnazioni', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Nuova assegnazione' })).toBeVisible()
    await page.getByRole('button', { name: 'Nuova assegnazione' }).click()
    await expect(page.getByText('Nuova assegnazione')).toBeVisible()
    await expect(page.getByLabel('Famiglia')).toBeVisible()
    await expect(page.getByLabel('Volontario')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Aggiungi collegamento' })).toBeDisabled()
  })

  test('link pubblico: avviso per volontario autenticato', async ({ page }) => {
    await login(page)
    // Attende le chiamate profilo/livello del layout prima di forzare il ruolo:
    // altrimenti la risposta admin potrebbe sovrascrivere il livello appena impostato.
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => localStorage.setItem('banco_level', 'volontario'))

    // Il guard rimanda un volontario alla pagina pubblica.
    await page.goto('/dashboard')
    await page.waitForURL('**/prenota')
    await expect(
      page.getByText('Accesso volontario: prenota dal link pubblico.')
    ).toBeVisible()

    await page.getByRole('button', { name: 'Esci' }).click()
    await expect(
      page.getByText('Accesso volontario: prenota dal link pubblico.')
    ).toHaveCount(0)
  })
})
