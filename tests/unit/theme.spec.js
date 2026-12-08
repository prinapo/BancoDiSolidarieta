import { describe, expect, it } from 'vitest'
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

import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, relative } from 'node:path'

const SRC = fileURLToPath(new URL('../../src', import.meta.url))
const ALLOWED = join('src', 'css', 'app.scss')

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
