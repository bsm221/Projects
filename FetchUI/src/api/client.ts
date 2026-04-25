import axios from 'axios'
import { useAuthStore } from '../store/auth'
import { useApiStatusStore } from '../store/apiStatus'

const client = axios.create({
  //baseURL: '/api',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' }
})

// Attach Bearer token to all requests (unless explicitly skipped)
client.interceptors.request.use((config) => {
  const { token } = useAuthStore.getState() as any

  if (token) {
    config.headers = config.headers ?? {}
    config.headers['Authorization'] = `Bearer ${token}`
  }
  return config
})

// Global error handler

client.interceptors.response.use(
  (response) => {
    // ✅ any successful response => online
    useApiStatusStore.getState().setOnline()
    return response
  },
  (error) => {
    const status = error.response?.status
    const url: string = error.config?.url ?? ''

    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') || 
      url.includes('/auth/logout')

    // ✅ Network/timeout/CORS often has no response
    if (!error.response) {
      useApiStatusStore.getState().setOffline(error.message)
      return Promise.reject(error)
    }

    // ✅ 403: do NOT logout. Let UI show message.
    if (status === 403) {
      // optional: store a one-time reason for UI to show
      sessionStorage.setItem('auth-forbidden-reason', error.response?.data?.error ?? 'Forbidden')
      return Promise.reject(error)
    }

    // ✅ 401: logout + redirect (except auth routes)
    if (status === 401 && !isAuthRoute) {
      sessionStorage.setItem('auth-redirect-reason', 'Session expired. Please sign in again.')
      useAuthStore.getState().logout()
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  }
)


export default client