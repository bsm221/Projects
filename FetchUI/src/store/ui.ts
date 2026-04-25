import { create } from 'zustand'

interface UiState {
  // Admin toggle (existing)
  adminViewAllNotes: boolean
  setAdminViewAllNotes: (value: boolean) => void

  // ✅ NEW: Show Shared Notes toggle (for all users)
  showSharedNotes: boolean
  setShowSharedNotes: (value: boolean) => void

  resetUi: () => void
}

export const useUiStore = create<UiState>((set) => ({
  adminViewAllNotes: false, // ✅ default OFF
  setAdminViewAllNotes: (value) => set({ adminViewAllNotes: value }),

  showSharedNotes: true, // ✅ default ON
  setShowSharedNotes: (value) => set({ showSharedNotes: value }),

  resetUi: () => set({
    adminViewAllNotes: false,
    showSharedNotes: true
  })
}))