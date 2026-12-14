import { describe, expect, it } from 'vitest'
import { generateTemporaryPassword, validatePassword } from 'src/utils/password'

describe('password', () => {
  it('richiede almeno 8 caratteri e una maiuscola', () => {
    const short = 'x'.repeat(7)
    const noUppercase = 'x'.repeat(8)
    const valid = `A${'x'.repeat(7)}`

    expect(validatePassword(short)).toMatch(/8 caratteri/i)
    expect(validatePassword(noUppercase)).toMatch(/maiuscola/i)
    expect(validatePassword(valid)).toBe('')
  })

  it('genera password sempre valide', () => {
    for (let index = 0; index < 20; index += 1) {
      const password = generateTemporaryPassword()
      expect(password.length).toBeGreaterThanOrEqual(8)
      expect(validatePassword(password)).toBe('')
    }
  })
})
