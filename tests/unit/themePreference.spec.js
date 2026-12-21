import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('quasar', () => ({
  Dark: { set: vi.fn() }
}))

import { Dark } from 'quasar'
import {
  THEME_STORAGE_KEY,
  normalizeThemeMode,
  readThemeMode,
  resolveTheme,
  writeThemeMode
} from 'src/utils/themePreference'
import { useThemeStore } from 'src/stores/theme'

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key)
  }
}

describe('preferenza tema', () => {
  it('normalizza solo sistema, chiaro e scuro', () => {
    expect(normalizeThemeMode('system')).toBe('system')
    expect(normalizeThemeMode(' light ')).toBe('light')
    expect(normalizeThemeMode('DARK')).toBe('dark')
    expect(normalizeThemeMode('sepia')).toBe('system')
    expect(normalizeThemeMode(null)).toBe('system')
  })

  it('risolve la scelta esplicita e segue il sistema solo in modalità system', () => {
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('sconosciuto', true)).toBe('dark')
  })

  it('legge e scrive la preferenza con la chiave dedicata', () => {
    const storage = memoryStorage()
    expect(readThemeMode(storage)).toBe('system')

    expect(writeThemeMode('dark', storage)).toBe('dark')
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(readThemeMode(storage)).toBe('dark')

    expect(writeThemeMode('invalido', storage)).toBe('system')
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('system')
  })

  it('non fallisce se lo storage non è disponibile', () => {
    const broken = {
      getItem: () => {
        throw new Error('storage bloccato')
      },
      setItem: () => {
        throw new Error('storage bloccato')
      }
    }
    expect(readThemeMode(broken)).toBe('system')
    expect(writeThemeMode('light', broken)).toBe('light')
  })
})

describe('store del tema', () => {
  let changeListener
  let meta
  let colorValue

  beforeEach(() => {
    setActivePinia(createPinia())
    globalThis.localStorage = memoryStorage()
    changeListener = null
    meta = { content: '', setAttribute: vi.fn((name, value) => (meta.content = value)) }
    colorValue = '#f08a4b'
    globalThis.document = {
      querySelector: vi.fn((selector) =>
        selector === 'meta[name="theme-color"]' ? meta : null
      ),
      body: {}
    }
    globalThis.getComputedStyle = vi.fn(() => ({
      getPropertyValue: vi.fn(() => ` ${colorValue} `)
    }))
    globalThis.window = {
      matchMedia: vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn((event, listener) => {
          if (event === 'change') changeListener = listener
        }),
        removeEventListener: vi.fn()
      }))
    }
    Dark.set.mockReset()
  })

  afterEach(() => {
    useThemeStore().dispose()
    delete globalThis.localStorage
    delete globalThis.document
    delete globalThis.window
    delete globalThis.getComputedStyle
    vi.clearAllMocks()
  })

  it('all’avvio applica il tema salvato prima del mount e aggiorna theme-color', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')

    const theme = useThemeStore()
    theme.init()

    expect(theme.mode).toBe('dark')
    expect(theme.resolvedTheme).toBe('dark')
    expect(theme.isDark).toBe(true)
    expect(Dark.set).toHaveBeenCalledWith(true)
    expect(meta.content).toBe('#f08a4b')
    expect(globalThis.window.matchMedia).toHaveBeenCalledWith(
      '(prefers-color-scheme: dark)'
    )
  })

  it('in modalità sistema segue i cambi del sistema operativo', () => {
    localStorage.removeItem(THEME_STORAGE_KEY)
    const theme = useThemeStore()
    theme.init()

    expect(theme.mode).toBe('system')
    expect(theme.resolvedTheme).toBe('dark')
    expect(Dark.set).toHaveBeenLastCalledWith(true)

    colorValue = '#c24b10'
    changeListener({ matches: false })

    expect(theme.systemDark).toBe(false)
    expect(theme.resolvedTheme).toBe('light')
    expect(Dark.set).toHaveBeenLastCalledWith(false)
    expect(meta.content).toBe('#c24b10')
  })

  it('salva la scelta solo tramite lo store e applica subito il tema', () => {
    const theme = useThemeStore()
    theme.init()
    Dark.set.mockClear()

    theme.setMode('light')
    expect(theme.mode).toBe('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(Dark.set).toHaveBeenCalledWith(false)

    theme.setMode('dark')
    expect(theme.mode).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(Dark.set).toHaveBeenCalledWith(true)
  })
})

describe('bootstrap del tema in index.html', () => {
  it('applica body--dark e theme-color prima del bundle', async () => {
    const { readFileSync } = await import('node:fs')
    const { fileURLToPath } = await import('node:url')
    const html = readFileSync(
      fileURLToPath(new URL('../../index.html', import.meta.url)),
      'utf8'
    )

    const inlineScript = html.indexOf("localStorage.getItem('banco_theme')")
    const moduleScript = html.indexOf('type="module"')
    expect(inlineScript).toBeGreaterThan(-1)
    expect(inlineScript).toBeLessThan(moduleScript)
    expect(html).toContain('body--dark')
    expect(html).toContain('data-theme-dark="%THEME_COLOR_DARK%"')
    expect(html).toContain("meta[name=\"theme-color\"]")
  })

  it('legge il colore scuro da app.scss senza duplicarlo', async () => {
    const { themeColors, themeColorsDark } = await import('../../scripts/theme-colors.mjs')
    expect(themeColors.primary).toBe('#c24b10')
    expect(themeColorsDark.primary).toBe('#f08a4b')
  })
})
