const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'

/**
 * Genera una password temporanea leggibile (senza caratteri ambigui).
 * Usa crypto quando disponibile, con fallback per ambienti di test.
 */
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
  return Array.from(values, (value) => ALPHABET[value % ALPHABET.length]).join('')
}
