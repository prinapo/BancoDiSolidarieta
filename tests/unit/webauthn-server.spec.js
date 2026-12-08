import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  allowedOrigins,
  normalizeEmail,
  parseTtlMs,
  requestOrigin,
  rpIdFor,
  sanitizeLabel,
  signChallenge,
  verifyChallenge
} from '../../directus/extensions/banco-api/src/webauthn.js'

function fakeRequest({ origin = 'https://development.bdsgp2.org', userAgent = '' } = {}) {
  return {
    get(header) {
      if (header === 'origin') return origin
      if (header === 'user-agent') return userAgent
      return undefined
    }
  }
}

const ORIGINAL_ENV = { ...process.env }

beforeEach(() => {
  process.env.WEBAUTHN_SECRET = 'test-secret'
  process.env.WEBAUTHN_ALLOWED_ORIGINS = 'https://development.bdsgp2.org,https://volontari.bdsgp2.org'
})

afterEach(() => {
  process.env = { ...ORIGINAL_ENV }
})

describe('challenge WebAuthn', () => {
  it('firma e verifica un payload', () => {
    const token = signChallenge({ ch: 'abc', u: 'user-1', t: 'auth', exp: Date.now() + 60_000 })
    const payload = verifyChallenge(token)
    expect(payload).toMatchObject({ ch: 'abc', u: 'user-1', t: 'auth' })
  })

  it('rifiuta un token manomesso', () => {
    const token = signChallenge({ ch: 'abc', exp: Date.now() + 60_000 })
    const [body, signature] = token.split('.')
    const tampered = `${body}x.${signature}`
    expect(() => verifyChallenge(tampered)).toThrow('Challenge WebAuthn non valida.')
  })

  it('rifiuta un token scaduto', () => {
    const token = signChallenge({ ch: 'abc', exp: Date.now() - 1 })
    expect(() => verifyChallenge(token)).toThrow('Challenge WebAuthn scaduta. Riprova.')
  })

  it('rifiuta un token assente o malformato', () => {
    expect(() => verifyChallenge('')).toThrow('Challenge WebAuthn non valida.')
    expect(() => verifyChallenge('solo-body')).toThrow('Challenge WebAuthn non valida.')
  })

  it('richiede un segreto configurato', () => {
    delete process.env.WEBAUTHN_SECRET
    delete process.env.SECRET
    expect(() => signChallenge({ exp: Date.now() + 1000 })).toThrow(
      'Configurazione WebAuthn mancante.'
    )
  })
})

describe('configurazione origine e RP ID', () => {
  it('normalizza l’email', () => {
    expect(normalizeEmail('  Staff@Example.ORG ')).toBe('staff@example.org')
    expect(normalizeEmail(null)).toBe('')
  })

  it('legge le origini consentite e toglie lo slash finale', () => {
    expect(allowedOrigins()).toEqual([
      'https://development.bdsgp2.org',
      'https://volontari.bdsgp2.org'
    ])
  })

  it('accetta solo origini in allowlist', () => {
    expect(requestOrigin(fakeRequest())).toBe('https://development.bdsgp2.org')
    expect(() => requestOrigin(fakeRequest({ origin: 'https://evil.example' }))).toThrow(
      'Origine non autorizzata per WebAuthn.'
    )
    expect(() => requestOrigin(fakeRequest({ origin: '' }))).toThrow(
      'Origine non autorizzata per WebAuthn.'
    )
  })

  it('deriva il RP ID dal dominio dell’origine', () => {
    expect(rpIdFor('https://volontari.bdsgp2.org')).toBe('volontari.bdsgp2.org')
    expect(rpIdFor('http://localhost:9030')).toBe('localhost')
  })
})

describe('durata sessione', () => {
  it('interpreta secondi, minuti, ore e giorni', () => {
    expect(parseTtlMs('60')).toBe(60_000)
    expect(parseTtlMs('15m')).toBe(900_000)
    expect(parseTtlMs('2h')).toBe(7_200_000)
    expect(parseTtlMs('30d')).toBe(2_592_000_000)
  })

  it('usa il fallback per valori assenti o non validi', () => {
    expect(parseTtlMs('', 123)).toBe(123)
    expect(parseTtlMs(null, 123)).toBe(123)
    expect(parseTtlMs('boh', 123)).toBe(123)
  })
})

describe('etichetta del dispositivo', () => {
  it('usa un nome riconoscibile dal user agent', () => {
    expect(sanitizeLabel('', fakeRequest({ userAgent: 'Mozilla/5.0 (iPhone)' }))).toBe(
      'iPhone / iPad'
    )
    expect(sanitizeLabel('', fakeRequest({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)' }))).toBe(
      'Linux'
    )
    expect(sanitizeLabel('', fakeRequest())).toBe('Dispositivo')
  })

  it('rispetta l’etichetta scelta dall’utente e la limita in lunghezza', () => {
    expect(sanitizeLabel('  PC ufficio  ', fakeRequest())).toBe('PC ufficio')
    expect(sanitizeLabel('x'.repeat(100), fakeRequest())).toHaveLength(60)
  })
})
