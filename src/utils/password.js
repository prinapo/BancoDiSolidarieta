const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'

/**
 * Genera una password temporanea leggibile (senza caratteri ambigui).
 * Usa crypto quando disponibile, con fallback per ambienti di test.
 */
export function validatePassword(password) {
  const value = String(password || '')
  if (value.length < 8) return 'La password deve avere almeno 8 caratteri.'
  if (!/[A-Z]/.test(value)) return 'La password deve contenere almeno una maiuscola.'
  return ''
}

export function generateTemporaryPassword(length = 14) {
  const size = Math.max(8, Number(length) || 14)
  const values = new Uint32Array(size)
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(values)
  } else {
    for (let index = 0; index < size; index += 1) {
      values[index] = Math.floor(Math.random() * 0xffffffff)
    }
  }
  let password = Array.from(values, (value) => ALPHABET[value % ALPHABET.length]).join('')
  if (!/[A-Z]/.test(password)) password = `A${password.slice(1)}`
  return password
}
