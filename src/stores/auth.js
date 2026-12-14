import { startAuthentication, startRegistration } from '@simplewebauthn/browser'
import { defineStore } from 'pinia'
import { authService } from 'src/services/auth.service'
import {
  clearTokens,
  getRefreshToken,
  refreshAccessToken,
  storeTokens,
} from 'src/services/session'
import { webauthnService } from 'src/services/webauthn.service'
import { changePassword as changePasswordUseCase, loadStaffProfile } from 'src/usecases/staff'
import { homeRouteFor, normalizeLevel } from 'src/utils/roles'
import { apiErrorMessage } from 'src/utils/staff'
import { passkeyErrorMessage } from 'src/utils/webauthn'

function readStoredUser() {
  const raw = localStorage.getItem('banco_user')
  if (!raw || raw === 'undefined' || raw === 'null') return null
  try {
    return JSON.parse(raw)
  } catch (error) {
    console.warn('[auth] utente locale non valido, reset.', error)
    localStorage.removeItem('banco_user')
    return null
  }
}

function readStoredLevel() {
  return normalizeLevel(localStorage.getItem('banco_level'))
}

function readStoredMustChangePassword() {
  return localStorage.getItem('banco_must_change_password') === '1'
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: readStoredUser(),
    token: localStorage.getItem('banco_access_token') || null,
    refreshToken: getRefreshToken(),
    level: readStoredLevel(),
    mustChangePassword: readStoredMustChangePassword(),
    loading: false,
    passkeyLoading: false,
    error: null,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    isAdmin: (state) => state.level === 'admin',
    isManager: (state) => state.level === 'manager' || state.level === 'admin',
    isVolunteer: (state) => state.level === 'volontario',
    homeRoute: (state) => homeRouteFor(state.level),
    displayName: (state) =>
      [state.user?.first_name, state.user?.last_name].filter(Boolean).join(' ') ||
      state.user?.email ||
      'Staff',
  },
  actions: {
    async fetchUser() {
      const user = await authService.me()
      this.user = user
      this.mustChangePassword = Boolean(user?.must_change_password)
      localStorage.setItem('banco_user', JSON.stringify(user))
      if (this.mustChangePassword) {
        localStorage.setItem('banco_must_change_password', '1')
      } else {
        localStorage.removeItem('banco_must_change_password')
      }
      return user
    },

    async loadLevel() {
      if (!this.token) {
        this.level = null
        localStorage.removeItem('banco_level')
        return null
      }
      try {
        const profile = await loadStaffProfile()
        const level = profile.level
        this.level = level
        this.mustChangePassword = profile.mustChangePassword
        if (level) localStorage.setItem('banco_level', level)
        else localStorage.removeItem('banco_level')
        if (profile.mustChangePassword) {
          localStorage.setItem('banco_must_change_password', '1')
        } else {
          localStorage.removeItem('banco_must_change_password')
        }
        return level
      } catch (error) {
        // Il livello è un'informazione accessoria: se l'endpoint non risponde
        // manteniamo l'ultimo valore noto e lasciamo che il layout riprovi.
        if (!this.level) this.level = readStoredLevel()
        console.warn('[auth] livello non disponibile.', error)
        return this.level
      }
    },

    async login(email, password) {
      this.loading = true
      this.error = null
      this.level = null
      this.mustChangePassword = false
      localStorage.removeItem('banco_level')
      localStorage.removeItem('banco_must_change_password')
      try {
        const tokens = await authService.login(email, password)
        storeTokens(tokens)
        this.token = tokens.access_token
        this.refreshToken = tokens.refresh_token || getRefreshToken()
        await this.fetchUser()
        await this.loadLevel()
      } catch (error) {
        this.error = apiErrorMessage(error, 'Credenziali non valide')
        this.token = null
        this.user = null
        this.level = null
        this.mustChangePassword = false
        clearTokens()
        localStorage.removeItem('banco_user')
        localStorage.removeItem('banco_level')
        localStorage.removeItem('banco_must_change_password')
        throw error
      } finally {
        this.loading = false
      }
    },

    async refreshSession() {
      this.token = await refreshAccessToken()
      this.refreshToken = getRefreshToken()
      if (!this.user) await this.fetchUser()
      if (!this.level) await this.loadLevel()
      return this.token
    },

    async loginWithPasskey(email) {
      this.passkeyLoading = true
      this.error = null
      this.level = null
      this.mustChangePassword = false
      localStorage.removeItem('banco_level')
      localStorage.removeItem('banco_must_change_password')
      try {
        const { options, challengeToken } = await webauthnService.authenticationOptions(email)
        const response = await startAuthentication({ optionsJSON: options })
        const result = await webauthnService.verifyAuthentication({ response, challengeToken })
        storeTokens({ refresh_token: result.refresh_token })
        this.refreshToken = result.refresh_token
        this.token = await refreshAccessToken()
        await this.fetchUser()
        await this.loadLevel()
      } catch (error) {
        this.error = passkeyErrorMessage(error)
        throw error
      } finally {
        this.passkeyLoading = false
      }
    },

    async registerPasskey(label = '') {
      this.passkeyLoading = true
      this.error = null
      try {
        const { options, challengeToken } = await webauthnService.registrationOptions()
        const response = await startRegistration({ optionsJSON: options })
        return await webauthnService.verifyRegistration({ response, challengeToken, label })
      } catch (error) {
        this.error = passkeyErrorMessage(error)
        throw error
      } finally {
        this.passkeyLoading = false
      }
    },

    async changePassword(currentPassword, newPassword) {
      await changePasswordUseCase(currentPassword, newPassword)
      this.mustChangePassword = false
      if (this.user) {
        this.user = { ...this.user, must_change_password: false }
        localStorage.setItem('banco_user', JSON.stringify(this.user))
      }
      localStorage.removeItem('banco_must_change_password')
    },

    async loadPasskeys() {
      return webauthnService.listCredentials()
    },

    async removePasskey(id) {
      await webauthnService.removeCredential(id)
    },

    async logout() {
      // Lo stato locale va azzerato subito: il guard del router deve vedere la
      // sessione chiusa anche se la revoca server è ancora in corso.
      const refreshToken = this.refreshToken
      this.token = null
      this.refreshToken = null
      this.user = null
      this.level = null
      this.mustChangePassword = false
      this.error = null
      clearTokens()
      localStorage.removeItem('banco_user')
      localStorage.removeItem('banco_level')
      localStorage.removeItem('banco_must_change_password')

      if (!refreshToken) return
      try {
        await authService.logout(refreshToken)
      } catch (error) {
        console.warn('[auth] revoca della sessione non riuscita.', error)
      }
    },
  },
})
