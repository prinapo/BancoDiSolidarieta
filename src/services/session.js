import axios from 'axios'

/**
 * API base URL condivisa da axios, refresh e servizi. In locale Vite fa da
 * proxy su /api; negli ambienti deployati arriva da VITE_API_URL.
 */
export const API_URL = import.meta.env.VITE_API_URL || '/api'

export const ACCESS_KEY = 'banco_access_token'
export const REFRESH_KEY = 'banco_refresh_token'

let inFlightRefresh = null

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY)
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY)
}

export function storeTokens({ access_token: accessToken, refresh_token: refreshToken } = {}) {
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken)
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken)
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY)
  localStorage.removeItem(REFRESH_KEY)
}

/**
 * Distingue una sessione davvero scaduta da un errore transitorio di rete:
 * solo nel primo caso il frontend deve sloggare l'utente.
 */
export function isSessionExpired(error) {
  const status = error?.response?.status
  if (status === 401 || status === 403) return true
  return error?.message === 'Sessione scaduta'
}

/**
 * Rinnova l'access token usando il refresh token Directus. Single-flight:
 * richieste concorrenti condividono la stessa promise. Non passa dall'istanza
 * `api` per evitare ricorsione sull'interceptor 401.
 */
export function refreshAccessToken() {
  if (inFlightRefresh) return inFlightRefresh

  inFlightRefresh = (async () => {
    const refreshToken = getRefreshToken()
    if (!refreshToken) throw new Error('Sessione scaduta')

    const response = await axios.post(`${API_URL}/auth/refresh`, {
      refresh_token: refreshToken,
      mode: 'json',
    })
    const data = response.data?.data
    if (!data?.access_token) throw new Error('Rinnovo della sessione non riuscito')
    storeTokens(data)
    return data.access_token
  })().finally(() => {
    inFlightRefresh = null
  })

  return inFlightRefresh
}
