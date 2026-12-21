import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const APP_CSS_PATH = fileURLToPath(new URL('../../../src/css/app.scss', import.meta.url))

export function readAppCss() {
  return readFileSync(APP_CSS_PATH, 'utf8')
}

export function parseBlockTokens(css, selectorPattern) {
  const match = css.match(new RegExp(`${selectorPattern}\\s*\\{([^}]*)\\}`))
  if (!match) throw new Error(`Blocco CSS non trovato: ${selectorPattern}`)
  const tokens = {}
  for (const [, name, value] of match[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) {
    tokens[name] = value.trim()
  }
  return tokens
}

export function hexToRgb(hex) {
  let value = hex.replace('#', '')
  if (value.length === 3) value = [...value].map((char) => char + char).join('')
  return [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16))
}

export function luminance(hex) {
  const channels = hexToRgb(hex).map((value) => {
    const channel = value / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export function contrastRatio(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (lighter + 0.05) / (darker + 0.05)
}

export function resolveColor(tokens, name, seen = new Set()) {
  if (seen.has(name)) throw new Error(`Ciclo nei token: ${name}`)
  seen.add(name)
  const value = tokens[name]
  if (!value) throw new Error(`Token --${name} assente`)
  const alias = value.match(/^var\(--([\w-]+)\)$/)
  return alias ? resolveColor(tokens, alias[1], seen) : value
}

export function contrastForTokens(tokens, foreground, background) {
  return contrastRatio(
    resolveColor(tokens, foreground),
    resolveColor(tokens, background)
  )
}
