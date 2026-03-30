import { create } from 'zustand'
import type { User, Workspace } from '@/types/api-types'

interface AuthState {
  token: string | null
  user: User | null
  workspace: Workspace | null
  isAuthenticated: boolean
  setToken: (token: string) => void
  setUser: (user: User) => void
  setWorkspace: (workspace: Workspace) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  workspace: null,
  isAuthenticated: false,
  setToken: (token) => set({ token, isAuthenticated: true }),
  setUser: (user) => set({ user }),
  setWorkspace: (workspace) => set({ workspace }),
  logout: () => set({ token: null, user: null, workspace: null, isAuthenticated: false }),
}))
