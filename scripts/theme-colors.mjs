import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const cssPath = fileURLToPath(new URL('../src/css/app.scss', import.meta.url))
const css = readFileSync(cssPath, 'utf8')

function readToken(name) {
  const match = css.match(new RegExp(`^\\s*--${name}:\\s*([^;]+);`, 'm'))
  if (!match) throw new Error(`Token --${name} non trovato in src/css/app.scss`)
  return match[1].trim()
}

function readDarkToken(name) {
  const block = css.match(/body\.body--dark\s*\{([^}]*)\}/)
  if (!block) throw new Error('Blocco tema scuro non trovato in src/css/app.scss')
  const match = block[1].match(new RegExp(`--${name}:\\s*([^;]+);`))
  if (!match) throw new Error(`Token --${name} non trovato nel tema scuro`)
  return match[1].trim()
}

/**
 * Unica fonte dei colori per manifest, meta tag e asset statici.
 * I valori sono letti da src/css/app.scss: non duplicare qui i colori.
 */
export const themeColors = {
  primary: readToken('banco-primary'),
  primaryDark: readToken('banco-primary-dark'),
  accent: readToken('banco-accent'),
  background: readToken('banco-background'),
  onPrimary: readToken('banco-on-primary'),
  positive: readToken('banco-positive'),
  negative: readToken('banco-negative'),
  warning: readToken('banco-warning')
}

export const themeColorsDark = {
  primary: readDarkToken('banco-primary'),
  background: readDarkToken('banco-background')
}
