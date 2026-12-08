import api from './api'

export const authService = {
  login(email, password) {
    return api.post('/auth/login', { email, password, mode: 'json' }).then((response) => response.data.data)
  },

  logout(refreshToken) {
    return api.post('/auth/logout', { refresh_token: refreshToken, mode: 'json' })
  },

  me() {
    return api.get('/users/me').then((response) => response.data.data)
  },
}
