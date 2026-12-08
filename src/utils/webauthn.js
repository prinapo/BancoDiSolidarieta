import { apiErrorMessage } from 'src/utils/staff'

/**
 * Messaggio d'errore canonico per le operazioni con passkey. Gli errori del
 * browser (DOMException) non hanno una risposta HTTP, quindi vanno tradotti a
 * parte prima di ricadere sull'helper generico.
 */
export function passkeyErrorMessage(error) {
  if (error?.name === 'NotAllowedError') {
    return 'Operazione annullata o impronta/Face ID non disponibile.'
  }
  if (error?.name === 'InvalidStateError') {
    return 'Questo dispositivo ha già una passkey per l’account.'
  }
  if (error?.name === 'SecurityError') {
    return 'L’accesso con impronta richiede una connessione HTTPS.'
  }
  if (error?.name === 'NotSupportedError') {
    return 'Questo dispositivo non supporta l’accesso con impronta.'
  }
  return apiErrorMessage(error, 'Impossibile completare l’operazione con la passkey.')
}

/**
 * Le passkey richiedono WebAuthn e un contesto sicuro (HTTPS o localhost).
 * `scope` è iniettabile nei test.
 */
export function isPasskeySupported(scope = globalThis) {
  const target = scope?.window ?? scope
  if (!target) return false
  const secure = target.isSecureContext ?? scope?.isSecureContext ?? false
  return Boolean(target.PublicKeyCredential) && Boolean(secure)
}
