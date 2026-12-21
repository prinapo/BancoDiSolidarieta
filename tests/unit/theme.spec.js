import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'
import { eventColor, eventTypeColor } from 'src/utils/theme'

describe('colori eventi', () => {
  it('usa il token del tema per i tipi standard', () => {
    expect(eventTypeColor('scarico_camion')).toBe('var(--banco-accent)')
    expect(eventTypeColor('pulizia_banco')).toBe('var(--banco-warning)')
    expect(eventTypeColor('altro')).toBe('var(--banco-primary)')
  })

  it('ricade sul primary per un tipo sconosciuto', () => {
    expect(eventTypeColor('sconosciuto')).toBe('var(--banco-primary)')
  })

  it('rispetta il colore personalizzato solo se presente', () => {
    expect(eventColor({ tipo: 'scarico_camion', colore: '' })).toBe('var(--banco-accent)')
    expect(eventColor({ tipo: 'scarico_camion', colore: '#123456' })).toBe('#123456')
    expect(eventColor({ tipo: 'altro' })).toBe('var(--banco-primary)')
  })
})

const SRC = fileURLToPath(new URL('../../src', import.meta.url))
const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const ALLOWED = join('src', 'css', 'app.scss')
const APP_CSS_PATH = fileURLToPath(new URL('../../src/css/app.scss', import.meta.url))
const appCss = readFileSync(APP_CSS_PATH, 'utf8')

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })
}

describe('unica fonte dei colori', () => {
  it('non contiene colori letterali fuori da src/css/app.scss', () => {
    const offenders = walk(SRC)
      .filter((path) => /\.(vue|js|scss|css|svg)$/.test(path))
      .map((path) => relative(process.cwd(), path))
      .filter((path) => path !== ALLOWED)
      .filter((path) => /#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(readFileSync(path, 'utf8')))

    expect(offenders).toEqual([])
  })
})

function blockTokens(selectorPattern) {
  const match = appCss.match(new RegExp(`${selectorPattern}\\s*\\{([^}]*)\\}`))
  if (!match) throw new Error(`Blocco CSS non trovato: ${selectorPattern}`)
  const tokens = {}
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    tokens[name] = value.trim()
  }
  return tokens
}

const lightTokens = blockTokens(':root,\\s*body\\.body--light')
const darkTokens = blockTokens('body\\.body--dark')

const LIGHT_EXPECTED = {
  'banco-primary': '#c24b10',
  'banco-primary-dark': '#9f3f0b',
  'banco-primary-strong': '#9f3f0b',
  'banco-primary-soft': '#fbe2d5',
  'banco-on-primary': '#ffffff',
  'banco-secondary': '#315762',
  'banco-accent': '#315762',
  'banco-accent-soft': '#e7edef',
  'banco-background': '#efefef',
  'banco-surface': '#ffffff',
  'banco-surface-alt': '#f4f5f5',
  'banco-border': '#d6dee1',
  'banco-ink': '#315762',
  'banco-muted': '#4c6670',
  'banco-positive': '#526842',
  'banco-positive-soft': '#e7eeda',
  'banco-negative': '#8f4038',
  'banco-negative-soft': '#f3ded8',
  'banco-warning': '#b7791f',
  'banco-warning-ink': '#8a5a00',
  'banco-warning-soft': '#f7ebcb',
  'banco-info': '#2f6f7e',
  'banco-info-soft': '#dceef1',
  'banco-hero-from': '#c24b10',
  'banco-hero-to': '#9f3f0b',
  'banco-on-hero': '#ffffff'
}

const DARK_EXPECTED = {
  'banco-primary': '#f08a4b',
  'banco-primary-dark': '#c9631f',
  'banco-primary-strong': '#ffb47f',
  'banco-primary-soft': '#3a2418',
  'banco-on-primary': '#1b120c',
  'banco-secondary': '#8fb7c2',
  'banco-accent': '#8fb7c2',
  'banco-accent-soft': '#1f3138',
  'banco-background': '#15191b',
  'banco-surface': '#1c2326',
  'banco-surface-alt': '#232c30',
  'banco-border': '#33424a',
  'banco-ink': '#eef2f3',
  'banco-muted': '#a9b8bf',
  'banco-positive': '#a9c78f',
  'banco-positive-soft': '#22301c',
  'banco-negative': '#ff9d90',
  'banco-negative-soft': '#3a211f',
  'banco-warning': '#f0be6a',
  'banco-warning-ink': '#ffd18a',
  'banco-warning-soft': '#3a2d16',
  'banco-info': '#8fc7d3',
  'banco-info-soft': '#1c2f34',
  'banco-hero-from': '#7a3a14',
  'banco-hero-to': '#3f2110',
  'banco-on-hero': '#fff7f2'
}

const ALIASES = {
  'banco-text': 'var(--banco-ink)',
  'banco-text-muted': 'var(--banco-muted)',
  'banco-success': 'var(--banco-positive)',
  'banco-danger': 'var(--banco-negative)',
  'banco-danger-soft': 'var(--banco-negative-soft)',
  'banco-disabled-bg': 'var(--banco-surface-alt)',
  'banco-disabled-text': 'var(--banco-muted)'
}

const QUASAR_TOKENS = {
  'q-primary': 'var(--banco-primary)',
  'q-secondary': 'var(--banco-secondary)',
  'q-accent': 'var(--banco-accent)',
  'q-positive': 'var(--banco-positive)',
  'q-negative': 'var(--banco-negative)',
  'q-warning': 'var(--banco-warning-ink)',
  'q-info': 'var(--banco-info)'
}

describe('token del tema chiaro e scuro', () => {
  it('definisce i token del tema chiaro', () => {
    expect(lightTokens).toMatchObject(LIGHT_EXPECTED)
    expect(lightTokens).toMatchObject(ALIASES)
    expect(lightTokens).toMatchObject(QUASAR_TOKENS)
  })

  it('definisce i token del tema scuro sotto body.body--dark', () => {
    expect(darkTokens).toMatchObject(DARK_EXPECTED)
    expect(darkTokens).toMatchObject(ALIASES)
    expect(darkTokens).toMatchObject(QUASAR_TOKENS)
    expect(darkTokens['banco-focus-ring']).toContain('rgb(240 138 75 / 45%)')
    expect(darkTokens['banco-shadow']).toContain('rgb(0 0 0 /')
    expect(darkTokens['banco-shadow-sm']).toContain('rgb(0 0 0 /')
    expect(darkTokens['banco-shadow-lg']).toContain('rgb(0 0 0 /')
  })

  it('le classi semantiche usano i token dedicati', () => {
    expect(appCss).toMatch(/\.text-primary-strong\s*\{\s*color:\s*var\(--banco-primary-strong\)/)
    expect(appCss).toMatch(
      /\.banco-hero\s*\{[^}]*linear-gradient\(135deg,\s*var\(--banco-hero-from\),\s*var\(--banco-hero-to\)\)[^}]*color:\s*var\(--banco-on-hero\)/s
    )
  })
})

function hexToRgb(hex) {
  let value = hex.replace('#', '')
  if (value.length === 3) value = [...value].map((char) => char + char).join('')
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16))
}

function luminance(hex) {
  const channels = hexToRgb(hex).map((value) => {
    const channel = value / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrastRatio(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

function resolveColor(tokens, name, seen = new Set()) {
  if (seen.has(name)) throw new Error(`Ciclo nei token: ${name}`)
  seen.add(name)
  const value = tokens[name]
  if (!value) throw new Error(`Token --${name} assente`)
  const alias = value.match(/^var\(--([\w-]+)\)$/)
  return alias ? resolveColor(tokens, alias[1], seen) : value
}

const TEXT_CONTRAST_PAIRS = [
  ['banco-ink', 'banco-surface'],
  ['banco-ink', 'banco-background'],
  ['banco-muted', 'banco-surface'],
  ['banco-muted', 'banco-background'],
  ['banco-primary-strong', 'banco-surface'],
  ['banco-primary-strong', 'banco-primary-soft'],
  ['banco-on-primary', 'banco-primary'],
  ['banco-on-hero', 'banco-hero-from'],
  ['banco-on-hero', 'banco-hero-to'],
  ['banco-positive', 'banco-positive-soft'],
  ['banco-negative', 'banco-negative-soft'],
  ['banco-warning-ink', 'banco-warning-soft'],
  ['banco-info', 'banco-info-soft']
]

const UI_CONTRAST_PAIRS = [
  ['banco-primary', 'banco-surface'],
  ['banco-primary', 'banco-background'],
  ['banco-accent', 'banco-surface'],
  ['banco-accent', 'banco-background']
]

describe.each([
  ['chiaro', lightTokens],
  ['scuro', darkTokens]
])('contrasto del tema %s', (_theme, tokens) => {
  it('garantisce almeno 4.5:1 per il testo', () => {
    for (const [foreground, background] of TEXT_CONTRAST_PAIRS) {
      const ratio = contrastRatio(resolveColor(tokens, foreground), resolveColor(tokens, background))
      expect(ratio, `${foreground} su ${background}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('garantisce almeno 3:1 per elementi UI e icone', () => {
    for (const [foreground, background] of UI_CONTRAST_PAIRS) {
      const ratio = contrastRatio(resolveColor(tokens, foreground), resolveColor(tokens, background))
      expect(ratio, `${foreground} su ${background}`).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('font Manrope self-hosted', () => {
  const fontPath = join(ROOT, 'public', 'fonts', 'manrope-latin-variable.woff2')
  const licensePath = join(ROOT, 'public', 'fonts', 'OFL.txt')

  it('include il file woff2 e la licenza SIL OFL', () => {
    expect(existsSync(fontPath)).toBe(true)
    expect(existsSync(licensePath)).toBe(true)
    const font = readFileSync(fontPath)
    expect(font.subarray(0, 4).toString('ascii')).toBe('wOF2')
    expect(font.length).toBeGreaterThan(0)
    expect(readFileSync(licensePath, 'utf8')).toContain('SIL Open Font License')
  })

  it('dichiara @font-face e il fallback di sistema', () => {
    const fontFace = appCss.match(/@font-face\s*\{([^}]*)\}/s)?.[1] || ''
    expect(fontFace).toContain("font-family: 'Manrope'")
    expect(fontFace).toContain('font-weight: 200 800')
    expect(fontFace).toContain('font-display: swap')
    expect(fontFace).toContain("url('/fonts/manrope-latin-variable.woff2') format('woff2')")
    expect(appCss).toMatch(
      /body\s*\{[^}]*font-family:\s*'Manrope',\s*'Segoe UI',\s*system-ui,\s*-apple-system,\s*sans-serif;/s
    )
  })

  it('esegue il preload e include il font nel precache PWA', () => {
    const indexHtml = readFileSync(join(ROOT, 'index.html'), 'utf8')
    expect(indexHtml).toMatch(
      /<link[^>]+rel="preload"[^>]+href="\/fonts\/manrope-latin-variable\.woff2"[^>]+as="font"[^>]+type="font\/woff2"[^>]+crossorigin/
    )

    const viteConfig = readFileSync(join(ROOT, 'vite.config.js'), 'utf8')
    expect(viteConfig).toMatch(/workbox:\s*\{[\s\S]*globPatterns:\s*\[[^\]]*woff2/)
  })
})
