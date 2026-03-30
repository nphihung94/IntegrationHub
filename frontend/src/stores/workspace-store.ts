import { create } from 'zustand'
import type { Workspace } from '@/types/api-types'

interface WorkspaceState {
  workspaces: Workspace[]
  currentWorkspaceId: string | null
  setWorkspaces: (ws: Workspace[]) => void
  setCurrentWorkspace: (id: string) => void
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  workspaces: [],
  currentWorkspaceId: null,
  setWorkspaces: (workspaces) => set({ workspaces }),
  setCurrentWorkspace: (id) => set({ currentWorkspaceId: id }),
}))
