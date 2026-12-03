import { defineStore } from 'pinia'
import api from 'src/services/api'

function readStoredUser() {
  const raw = localStorage.getItem('banco_user')
  if (!raw || raw === 'undefined' || raw === 'null') return null
  try {
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem('banco_user')
    return null
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: readStoredUser(),
    token: localStorage.getItem('banco_access_token') || null,
    loading: false,
    error: null
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token),
    displayName: (state) =>
      [state.user?.first_name, state.user?.last_name].filter(Boolean).join(' ') ||
      state.user?.email ||
      'Staff'
  },
  actions: {
    async login(email, password) {
      this.loading = true
      this.error = null
      try {
        const { data } = await api.post('/auth/login', { email, password })
        this.token = data.data.access_token
        localStorage.setItem('banco_access_token', this.token)

        if (data.data.user) {
          this.user = data.data.user
        } else {
          const me = await api.get('/users/me')
          this.user = me.data.data
        }

        localStorage.setItem('banco_user', JSON.stringify(this.user))
      } catch (error) {
        this.error = error?.response?.data?.errors?.[0]?.message || 'Credenziali non valide'
        this.token = null
        this.user = null
        localStorage.removeItem('banco_access_token')
        localStorage.removeItem('banco_user')
        throw error
      } finally {
        this.loading = false
      }
    },
    logout() {
      this.token = null
      this.user = null
      localStorage.removeItem('banco_access_token')
      localStorage.removeItem('banco_user')
    }
  }
})
