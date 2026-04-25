import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { UserDto } from '../types'

type Nullable<T> = T | null

export interface AuthState {
  user: Nullable<UserDto>
  token: Nullable<string>
  expiresAt: Nullable<number> // epoch ms
  isAuthenticated: boolean

  // Back-compat: some screens may still call login(user)
  login: (user: UserDto) => void

  // Preferred: set entire session at login time
  setSession: (args: { user: UserDto; token: string; expiresAt: number }) => void

  // Preferred: update only token/expiry after refresh
  setToken: (args: { token: string; expiresAt: number }) => void

  /**
   * Logout locally + write audit log in API:
   * - default comments: "User Logout"
   * - auto logout: "Auto Logout"
   *
   * This remains synchronous for backward compatibility.
   */
  logout: (comments?: 'User Logout' | 'Auto Logout') => void

  getDisplayName: () => string
  getSecondsRemaining: () => number
  isExpiringSoon: (thresholdSeconds?: number) => boolean
}

/**
 * Decode JWT payload (no signature validation) to extract exp (seconds since epoch).
 * Converts to epoch milliseconds.
 */
export function decodeJwtExpMs(token: string): number | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null

    // base64url -> base64
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')

    // add required padding for atob()
    const pad = base64.length % 4
    if (pad) base64 += '='.repeat(4 - pad)

    const json = atob(base64)
    const payload = JSON.parse(json)

    const expSec = payload?.exp
    return typeof expSec === 'number' ? expSec * 1000 : null
  } catch {
    return null
  }
}

const STORAGE_KEY = 'fetch-auth'

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      expiresAt: null,
      isAuthenticated: false,

      login: (user: UserDto) => {
        // Backward compatible: user-only login
        set({ user, isAuthenticated: true })
      },

      setSession: ({ user, token, expiresAt }) => {
        set({
          user,
          token,
          expiresAt,
          isAuthenticated: true
        })
      },

      setToken: ({ token, expiresAt }) => {
        const { user } = get()
        set({
          token,
          expiresAt,
          isAuthenticated: !!user && !!token
        })
      },

      logout: (comments: 'User Logout' | 'Auto Logout' = 'User Logout') => {
        // Capture token BEFORE clearing state so we can send it even after store reset
        const token = get().token

        // Fire-and-forget audit call; do NOT block logout UX
        void (async () => {
          try {
            if (!token) return
            // Dynamic import avoids circular import at module init time
            const mod = await import('../api/client')
            const client = mod.default

            // Explicit Authorization header ensures request still has token
            // even after store is cleared.
            await client.post(
              '/auth/logout',
              { comments },
              { headers: { Authorization: `Bearer ${token}` } }
            )
          } catch {
            // Swallow errors: logout should always succeed locally
          }
        })()

        // Clear local auth state immediately
        set({ user: null, token: null, expiresAt: null, isAuthenticated: false })
        sessionStorage.removeItem(STORAGE_KEY)
      },

      getDisplayName: () => {
        const { user } = get()
        if (!user) return 'Guest'
        return user.fullName || user.username
      },

      getSecondsRemaining: () => {
        const { expiresAt } = get()
        if (!expiresAt) return 0
        return Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
      },

      isExpiringSoon: (thresholdSeconds = 120) => {
        const remaining = get().getSecondsRemaining()
        return remaining > 0 && remaining <= thresholdSeconds
      }
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        expiresAt: state.expiresAt,
        isAuthenticated: state.isAuthenticated
      })
    }
  )
)
