import axios from 'axios'
import { API_URL, clearTokens, getAccessToken, isSessionExpired, refreshAccessToken } from './session'

export { API_URL }

const api = axios.create({
  baseURL: API_URL,
  timeout: 20000
})

let isRefreshing = false
let failedQueue = []

function processQueue(error, token = null) {
  for (const entry of failedQueue) {
    if (error) entry.reject(error)
    else entry.resolve(token)
  }
  failedQueue = []
}

api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    const isAuthRequest = original?.url?.includes('/auth/')
    const isUnauthorized = error.response?.status === 401

    if (isUnauthorized && original && !isAuthRequest && !original._retry) {
      original._retry = true

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          original.headers.Authorization = `Bearer ${token}`
          return api(original)
        })
      }

      isRefreshing = true
      try {
        const token = await refreshAccessToken()
        processQueue(null, token)
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      } catch (refreshError) {
        processQueue(refreshError)
        if (isSessionExpired(refreshError)) {
          clearTokens()
          if (window.location.pathname !== '/login') {
            window.location.assign('/login')
          }
        }
        throw refreshError
      } finally {
        isRefreshing = false
      }
    }

    throw error
  }
)

export default api
