import apiClient from './api-client'
import type { TokenResponse, User } from '@/types/api-types'

export const authService = {
  async login(email: string, password: string, workspaceId?: string): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>('/auth/login', {
      email, password, workspace_id: workspaceId ?? null,
    })
    return data
  },
  async register(email: string, password: string, fullName: string): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/register', { email, password, full_name: fullName })
    return data
  },
  async refresh(): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>('/auth/refresh')
    return data
  },
  async logout(): Promise<void> {
    await apiClient.post('/auth/logout').catch(() => {})
  },
  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me')
    return data
  },
}
