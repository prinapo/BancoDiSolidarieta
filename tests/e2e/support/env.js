import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/**
 * Carica `.env` senza dipendenze aggiuntive. Le variabili già presenti
 * nell'ambiente hanno la precedenza, così in CI si possono usare secret.
 */
function loadDotEnv() {
  const envPath = resolve(PROJECT_ROOT, '.env')
  if (!existsSync(envPath)) return

  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf('=')
    if (separator === -1) continue

    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (key && process.env[key] === undefined) process.env[key] = value
  }
}

loadDotEnv()

export const BASE_URL =
  process.env.E2E_BASE_URL ||
  process.env.PUBLIC_URL ||
  'https://banco.57.131.50.250.nip.io'

export const API_URL = process.env.E2E_API_URL || `${BASE_URL}/api`

// Credenziali demo: mai committate, arrivano da `.env` (ignorato da git) o
// dalle variabili E2E_STAFF_EMAIL / E2E_STAFF_PASSWORD.
export const STAFF_EMAIL =
  process.env.E2E_STAFF_EMAIL || process.env.ADMIN_EMAIL || 'admin@example.org'
export const STAFF_PASSWORD =
  process.env.E2E_STAFF_PASSWORD || process.env.ADMIN_PASSWORD || ''

export const hasStaffCredentials = Boolean(STAFF_EMAIL && STAFF_PASSWORD)
