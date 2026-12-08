import api from './api'

const BASE = '/banco-api/webauthn'

function body(response) {
  return response.data
}

export const webauthnService = {
  registrationOptions() {
    return api.post(`${BASE}/register/options`).then(body)
  },

  verifyRegistration(payload) {
    return api.post(`${BASE}/register/verify`, payload).then(body)
  },

  authenticationOptions(email) {
    return api.post(`${BASE}/login/options`, { email }).then(body)
  },

  verifyAuthentication(payload) {
    return api.post(`${BASE}/login/verify`, payload).then(body)
  },

  listCredentials() {
    return api.get(`${BASE}/credentials`).then((response) => response.data.credentials)
  },

  removeCredential(id) {
    return api.delete(`${BASE}/credentials/${encodeURIComponent(id)}`).then(body)
  },
}
