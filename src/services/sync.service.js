import api from 'src/services/api'

const BASE = '/banco-api/dev/sync'

export const syncService = {
  status() {
    return api.get(`${BASE}/status`).then((response) => response.data)
  },
  download() {
    return api.post(`${BASE}/download`).then((response) => response.data)
  },
  importSnapshot(dir) {
    return api.post(`${BASE}/import`, { dir }).then((response) => response.data)
  }
}
