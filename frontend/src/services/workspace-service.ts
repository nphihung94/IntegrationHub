import apiClient from './api-client'
import type { Workspace } from '@/types/api-types'

export interface WorkspaceMember {
  id: string
  workspace_id: string
  user_id: string
  user_export: Record<string, unknown>
  role: number
  since: number
}

export const workspaceService = {
  async listMine(): Promise<Workspace[]> {
    const { data } = await apiClient.get<Workspace[]>('/workspaces')
    return data
  },
  async get(id: string): Promise<Workspace> {
    const { data } = await apiClient.get<Workspace>(`/workspaces/${id}`)
    return data
  },
  async update(id: string, payload: { name?: string; settings?: Record<string, unknown> }): Promise<Workspace> {
    const { data } = await apiClient.put<Workspace>(`/workspaces/${id}`, payload)
    return data
  },
  async listMembers(id: string): Promise<WorkspaceMember[]> {
    const { data } = await apiClient.get<WorkspaceMember[]>(`/workspaces/${id}/members`)
    return data
  },
  async inviteMember(workspaceId: string, email: string, role: number): Promise<WorkspaceMember> {
    const { data } = await apiClient.post<WorkspaceMember>(`/workspaces/${workspaceId}/members`, { email, role })
    return data
  },
  async changeRole(workspaceId: string, userId: string, role: number): Promise<void> {
    await apiClient.put(`/workspaces/${workspaceId}/members/${userId}`, { role })
  },
  async removeMember(workspaceId: string, userId: string): Promise<void> {
    await apiClient.delete(`/workspaces/${workspaceId}/members/${userId}`)
  },
}
