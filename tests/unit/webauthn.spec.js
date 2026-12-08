import { describe, expect, it } from 'vitest'
import { isPasskeySupported, passkeyErrorMessage } from 'src/utils/webauthn'

describe('messaggi di errore passkey', () => {
  it('traduce gli errori DOM del browser', () => {
    expect(passkeyErrorMessage({ name: 'NotAllowedError' })).toMatch(/annullata/)
    expect(passkeyErrorMessage({ name: 'InvalidStateError' })).toMatch(/già una passkey/)
    expect(passkeyErrorMessage({ name: 'SecurityError' })).toMatch(/HTTPS/)
    expect(passkeyErrorMessage({ name: 'NotSupportedError' })).toMatch(/non supporta/)
  })

  it('usa il messaggio dell’API quando presente', () => {
    expect(
      passkeyErrorMessage({ response: { data: { message: 'Nessuna passkey registrata.' } } })
    ).toBe('Nessuna passkey registrata.')
  })

  it('ha un fallback per errori sconosciuti', () => {
    expect(passkeyErrorMessage(new Error('boom'))).toBe('boom')
    expect(passkeyErrorMessage(null)).toMatch(/Impossibile completare/)
  })
})

describe('supporto alle passkey', () => {
  it('richiede WebAuthn e un contesto sicuro', () => {
    expect(isPasskeySupported({ PublicKeyCredential: () => {}, isSecureContext: true })).toBe(true)
    expect(isPasskeySupported({ PublicKeyCredential: () => {}, isSecureContext: false })).toBe(false)
    expect(isPasskeySupported({ isSecureContext: true })).toBe(false)
    expect(isPasskeySupported({})).toBe(false)
  })

  it('legge correttamente un oggetto con window annidata', () => {
    expect(
      isPasskeySupported({ window: { PublicKeyCredential: () => {}, isSecureContext: true } })
    ).toBe(true)
    expect(isPasskeySupported({ window: { isSecureContext: true } })).toBe(false)
  })
})
