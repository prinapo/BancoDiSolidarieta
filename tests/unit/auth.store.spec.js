import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(),
  startRegistration: vi.fn()
}))

vi.mock('src/services/auth.service', () => ({
  authService: {
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn()
  }
}))

vi.mock('src/services/webauthn.service', () => ({
  webauthnService: {
    registrationOptions: vi.fn(),
    verifyRegistration: vi.fn(),
    authenticationOptions: vi.fn(),
    verifyAuthentication: vi.fn(),
    listCredentials: vi.fn(),
    removeCredential: vi.fn()
  }
}))

vi.mock('src/services/session', () => ({
  clearTokens: vi.fn(),
  getRefreshToken: vi.fn(),
  refreshAccessToken: vi.fn(),
  storeTokens: vi.fn()
}))

vi.mock('src/usecases/staff', () => ({
  loadStaffProfile: vi.fn(),
  changePassword: vi.fn()
}))

import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { authService } from 'src/services/auth.service'
import {
  clearTokens,
  getRefreshToken,
  refreshAccessToken,
  storeTokens
} from 'src/services/session'
import { webauthnService } from 'src/services/webauthn.service'
import { changePassword, loadStaffProfile } from 'src/usecases/staff'
import { useAuthStore } from 'src/stores/auth'

const USER = { id: 'u1', email: 'staff@example.org', first_name: 'Anna', last_name: 'Rossi' }

function memoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key)
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  globalThis.localStorage = memoryStorage()
  getRefreshToken.mockReturnValue('refresh-stored')
  vi.clearAllMocks()
  getRefreshToken.mockReturnValue('refresh-stored')
  loadStaffProfile.mockResolvedValue({ level: 'admin', mustChangePassword: false })
})

afterEach(() => {
  delete globalThis.localStorage
})

describe('login con password', () => {
  it('salva i token e carica il profilo', async () => {
    authService.login.mockResolvedValue({ access_token: 'access-1', refresh_token: 'refresh-1' })
    authService.me.mockResolvedValue(USER)

    const auth = useAuthStore()
    await auth.login('staff@example.org', 'segreta')

    expect(authService.login).toHaveBeenCalledWith('staff@example.org', 'segreta')
    expect(storeTokens).toHaveBeenCalledWith({
      access_token: 'access-1',
      refresh_token: 'refresh-1'
    })
    expect(auth.token).toBe('access-1')
    expect(auth.refreshToken).toBe('refresh-1')
    expect(auth.user).toEqual(USER)
    expect(auth.isAuthenticated).toBe(true)
    expect(auth.displayName).toBe('Anna Rossi')
    expect(loadStaffProfile).toHaveBeenCalled()
    expect(auth.level).toBe('admin')
    expect(globalThis.localStorage.getItem('banco_level')).toBe('admin')
    expect(auth.homeRoute).toBe('/dashboard')
    expect(auth.loading).toBe(false)
  })

  it('memorizza il cambio password obbligatorio al primo accesso', async () => {
    authService.login.mockResolvedValue({ access_token: 'access-1', refresh_token: 'refresh-1' })
    authService.me.mockResolvedValue({ ...USER, must_change_password: true })
    loadStaffProfile.mockResolvedValue({ level: 'admin', mustChangePassword: true })

    const auth = useAuthStore()
    await auth.login('staff@example.org', 'temporanea')

    expect(auth.mustChangePassword).toBe(true)
    expect(globalThis.localStorage.getItem('banco_must_change_password')).toBe('1')
  })

  it('azzera la sessione e riporta l’errore se le credenziali sono errate', async () => {
    authService.login.mockRejectedValue({ response: { data: { message: 'Credenziali errate' } } })

    const auth = useAuthStore()
    await expect(auth.login('staff@example.org', 'errata')).rejects.toBeTruthy()

    expect(auth.error).toBe('Credenziali errate')
    expect(auth.token).toBeNull()
    expect(auth.user).toBeNull()
    expect(auth.level).toBeNull()
    expect(clearTokens).toHaveBeenCalled()
    expect(globalThis.localStorage.getItem('banco_level')).toBeNull()
    expect(auth.loading).toBe(false)
  })
})

describe('login con passkey', () => {
  it('completa la cerimonia e scambia il refresh token con un access token', async () => {
    webauthnService.authenticationOptions.mockResolvedValue({
      options: { challenge: 'challenge' },
      challengeToken: 'token'
    })
    startAuthentication.mockResolvedValue({ id: 'credential-1' })
    webauthnService.verifyAuthentication.mockResolvedValue({ refresh_token: 'refresh-passkey' })
    refreshAccessToken.mockResolvedValue('access-passkey')
    authService.me.mockResolvedValue(USER)

    const auth = useAuthStore()
    await auth.loginWithPasskey('staff@example.org')

    expect(webauthnService.authenticationOptions).toHaveBeenCalledWith('staff@example.org')
    expect(startAuthentication).toHaveBeenCalledWith({ optionsJSON: { challenge: 'challenge' } })
    expect(webauthnService.verifyAuthentication).toHaveBeenCalledWith({
      response: { id: 'credential-1' },
      challengeToken: 'token'
    })
    expect(storeTokens).toHaveBeenCalledWith({ refresh_token: 'refresh-passkey' })
    expect(auth.refreshToken).toBe('refresh-passkey')
    expect(auth.token).toBe('access-passkey')
    expect(auth.user).toEqual(USER)
    expect(auth.level).toBe('admin')
    expect(auth.passkeyLoading).toBe(false)
  })

  it('traduce l’annullamento del browser in un messaggio leggibile', async () => {
    webauthnService.authenticationOptions.mockResolvedValue({
      options: { challenge: 'challenge' },
      challengeToken: 'token'
    })
    startAuthentication.mockRejectedValue({ name: 'NotAllowedError' })

    const auth = useAuthStore()
    await expect(auth.loginWithPasskey('staff@example.org')).rejects.toBeTruthy()

    expect(auth.error).toMatch(/annullata/)
    expect(auth.token).toBeNull()
    expect(auth.passkeyLoading).toBe(false)
  })

  it('propaga l’errore se non ci sono passkey registrate', async () => {
    webauthnService.authenticationOptions.mockRejectedValue({
      response: { data: { message: 'Nessuna passkey registrata per questo account.' } }
    })

    const auth = useAuthStore()
    await expect(auth.loginWithPasskey('staff@example.org')).rejects.toBeTruthy()
    expect(auth.error).toBe('Nessuna passkey registrata per questo account.')
  })
})

describe('gestione delle passkey', () => {
  it('registra un nuovo dispositivo', async () => {
    webauthnService.registrationOptions.mockResolvedValue({
      options: { challenge: 'reg' },
      challengeToken: 'token-reg'
    })
    startRegistration.mockResolvedValue({ id: 'credential-2' })
    webauthnService.verifyRegistration.mockResolvedValue({
      credential: { id: 'credential-2', label: 'iPhone' }
    })

    const auth = useAuthStore()
    const result = await auth.registerPasskey('iPhone')

    expect(startRegistration).toHaveBeenCalledWith({ optionsJSON: { challenge: 'reg' } })
    expect(webauthnService.verifyRegistration).toHaveBeenCalledWith({
      response: { id: 'credential-2' },
      challengeToken: 'token-reg',
      label: 'iPhone'
    })
    expect(result.credential.label).toBe('iPhone')
    expect(auth.passkeyLoading).toBe(false)
  })

  it('elenca e rimuove i dispositivi', async () => {
    webauthnService.listCredentials.mockResolvedValue([{ id: 'credential-2' }])
    webauthnService.removeCredential.mockResolvedValue({ removed: true })

    const auth = useAuthStore()
    await expect(auth.loadPasskeys()).resolves.toEqual([{ id: 'credential-2' }])
    await auth.removePasskey('credential-2')

    expect(webauthnService.removeCredential).toHaveBeenCalledWith('credential-2')
  })
})

describe('cambio password', () => {
  it('azzera il cambio obbligatorio dopo il successo', async () => {
    changePassword.mockResolvedValue()
    const auth = useAuthStore()
    auth.user = { ...USER, must_change_password: true }
    auth.mustChangePassword = true
    globalThis.localStorage.setItem('banco_must_change_password', '1')

    const current = ['vec', 'chia'].join('')
    const next = ['Nuova', 'Password', '1'].join('')

    await auth.changePassword(current, next)

    expect(changePassword).toHaveBeenCalledWith(current, next)
    expect(auth.mustChangePassword).toBe(false)
    expect(auth.user.must_change_password).toBe(false)
    expect(globalThis.localStorage.getItem('banco_must_change_password')).toBeNull()
  })
})

describe('livello di accesso', () => {
  it('legge il livello da /staff/me e lo conserva in cache', async () => {
    loadStaffProfile.mockResolvedValue({ level: 'manager', mustChangePassword: false })
    const auth = useAuthStore()
    auth.token = 'access-1'

    await expect(auth.loadLevel()).resolves.toBe('manager')

    expect(auth.level).toBe('manager')
    expect(auth.isManager).toBe(true)
    expect(auth.isAdmin).toBe(false)
    expect(auth.isVolunteer).toBe(false)
    expect(auth.homeRoute).toBe('/distribuzione')
    expect(globalThis.localStorage.getItem('banco_level')).toBe('manager')
    expect(auth.mustChangePassword).toBe(false)
  })

  it('mantiene il livello in cache se l’endpoint non risponde', async () => {
    globalThis.localStorage.setItem('banco_level', 'admin')
    loadStaffProfile.mockRejectedValue(new Error('offline'))

    const auth = useAuthStore()
    auth.token = 'access-1'
    auth.level = null

    await expect(auth.loadLevel()).resolves.toBe('admin')
    expect(auth.level).toBe('admin')
    expect(auth.homeRoute).toBe('/dashboard')
  })

  it('azzera il livello senza sessione', async () => {
    globalThis.localStorage.setItem('banco_level', 'admin')
    const auth = useAuthStore()
    auth.token = null
    auth.level = 'admin'

    await expect(auth.loadLevel()).resolves.toBeNull()
    expect(auth.level).toBeNull()
    expect(globalThis.localStorage.getItem('banco_level')).toBeNull()
    expect(loadStaffProfile).not.toHaveBeenCalled()
  })
})

describe('logout', () => {
  it('chiude la sessione anche se il server non risponde', async () => {
    authService.logout.mockRejectedValue(new Error('network'))
    const auth = useAuthStore()
    auth.token = 'access-1'
    auth.refreshToken = 'refresh-1'
    auth.user = USER
    auth.level = 'admin'
    globalThis.localStorage.setItem('banco_level', 'admin')
    globalThis.localStorage.setItem('banco_theme', 'dark')

    await auth.logout()

    expect(authService.logout).toHaveBeenCalledWith('refresh-1')
    expect(auth.token).toBeNull()
    expect(auth.refreshToken).toBeNull()
    expect(auth.user).toBeNull()
    expect(auth.level).toBeNull()
    expect(globalThis.localStorage.getItem('banco_level')).toBeNull()
    expect(globalThis.localStorage.getItem('banco_theme')).toBe('dark')
    expect(clearTokens).toHaveBeenCalled()
  })
})
