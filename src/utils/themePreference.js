/**
 * Preferenza tema locale dell'utente.
 *
 * `banco_theme` è separata dai dati di sessione: il logout non la tocca.
 * Le funzioni pure qui sotto sono l'unico punto che normalizza e risolve
 * la scelta tra sistema, chiaro e scuro.
 */
export const THEME_STORAGE_KEY = 'banco_theme'
export const THEME_SYSTEM_QUERY = '(prefers-color-scheme: dark)'
export const THEME_MODES = ['system', 'light', 'dark']
export const DEFAULT_THEME_MODE = 'system'

function resolveStorage(storage) {
  if (storage) return storage
  return typeof localStorage !== 'undefined' ? localStorage : null
}

export function normalizeThemeMode(value) {
  const mode = String(value || '')
    .trim()
    .toLowerCase()
  return THEME_MODES.includes(mode) ? mode : DEFAULT_THEME_MODE
}

export function readThemeMode(storage) {
  try {
    return normalizeThemeMode(resolveStorage(storage)?.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME_MODE
  }
}

export function writeThemeMode(mode, storage) {
  const normalized = normalizeThemeMode(mode)
  try {
    resolveStorage(storage)?.setItem(THEME_STORAGE_KEY, normalized)
  } catch {
    // Senza storage disponibile la scelta resta valida solo in memoria.
  }
  return normalized
}

export function resolveTheme(mode, prefersDark) {
  const normalized = normalizeThemeMode(mode)
  if (normalized === 'dark') return 'dark'
  if (normalized === 'light') return 'light'
  return prefersDark ? 'dark' : 'light'
}
