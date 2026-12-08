import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('axios', () => ({
  default: {
    post: vi.fn()
  }
}))

import axios from 'axios'
import {
  ACCESS_KEY,
  REFRESH_KEY,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  isSessionExpired,
  refreshAccessToken,
  storeTokens
} from 'src/services/session'

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
    clear: () => data.clear()
  }
}

beforeEach(() => {
  globalThis.localStorage = memoryStorage()
  axios.post.mockReset()
})

afterEach(() => {
  delete globalThis.localStorage
  vi.clearAllMocks()
})

describe('token storage', () => {
  it('salva access e refresh token', () => {
    storeTokens({ access_token: 'access-1', refresh_token: 'refresh-1' })
    expect(getAccessToken()).toBe('access-1')
    expect(getRefreshToken()).toBe('refresh-1')
    expect(localStorage.getItem(ACCESS_KEY)).toBe('access-1')
    expect(localStorage.getItem(REFRESH_KEY)).toBe('refresh-1')
  })

  it('non cancella i token esistenti se il payload è parziale', () => {
    storeTokens({ access_token: 'access-1', refresh_token: 'refresh-1' })
    storeTokens({ refresh_token: 'refresh-2' })
    expect(getAccessToken()).toBe('access-1')
    expect(getRefreshToken()).toBe('refresh-2')
  })

  it('svuota entrambi i token', () => {
    storeTokens({ access_token: 'a', refresh_token: 'r' })
    clearTokens()
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })
})

describe('sessione scaduta', () => {
  it('riconosce 401/403 e la mancanza del refresh token', () => {
    expect(isSessionExpired({ response: { status: 401 } })).toBe(true)
    expect(isSessionExpired({ response: { status: 403 } })).toBe(true)
    expect(isSessionExpired(new Error('Sessione scaduta'))).toBe(true)
  })

  it('non tratta come scadenza gli errori transitori', () => {
    expect(isSessionExpired(new Error('Network Error'))).toBe(false)
    expect(isSessionExpired({ response: { status: 500 } })).toBe(false)
    expect(isSessionExpired({ response: { status: 503 } })).toBe(false)
    expect(isSessionExpired(null)).toBe(false)
  })
})

describe('refresh della sessione', () => {
  it('fallisce subito senza refresh token', async () => {
    await expect(refreshAccessToken()).rejects.toThrow('Sessione scaduta')
    expect(axios.post).not.toHaveBeenCalled()
  })

  it('scambia il refresh token e salva la nuova coppia', async () => {
    storeTokens({ refresh_token: 'refresh-1' })
    axios.post.mockResolvedValue({
      data: { data: { access_token: 'access-2', refresh_token: 'refresh-2' } }
    })

    await expect(refreshAccessToken()).resolves.toBe('access-2')

    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/auth/refresh'),
      expect.objectContaining({ refresh_token: 'refresh-1', mode: 'json' })
    )
    expect(getAccessToken()).toBe('access-2')
    expect(getRefreshToken()).toBe('refresh-2')
  })

  it('è single-flight: richieste concorrenti usano una sola chiamata', async () => {
    storeTokens({ refresh_token: 'refresh-1' })
    let resolvePost
    axios.post.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve
      })
    )

    const first = refreshAccessToken()
    const second = refreshAccessToken()
    expect(axios.post).toHaveBeenCalledTimes(1)

    resolvePost({ data: { data: { access_token: 'access-2', refresh_token: 'refresh-2' } } })
    await expect(Promise.all([first, second])).resolves.toEqual(['access-2', 'access-2'])
  })

  it('propaga l’errore e non salva token se la risposta è anomala', async () => {
    storeTokens({ refresh_token: 'refresh-1' })
    axios.post.mockResolvedValue({ data: { data: {} } })

    await expect(refreshAccessToken()).rejects.toThrow('Rinnovo della sessione non riuscito')
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBe('refresh-1')
  })
})
