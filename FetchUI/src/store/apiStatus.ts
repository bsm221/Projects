import { create } from 'zustand'

interface ApiStatusState {
  isOnline: boolean
  lastError?: string
  lastChangedAt?: number
  setOnline: () => void
  setOffline: (err?: string) => void
}

export const useApiStatusStore = create<ApiStatusState>((set) => ({
  isOnline: true,
  lastError: undefined,
  lastChangedAt: Date.now(),
  setOnline: () => set({ isOnline: true, lastError: undefined, lastChangedAt: Date.now() }),
  setOffline: (err) => set({ isOnline: false, lastError: err ?? 'API unreachable', lastChangedAt: Date.now() })
}))