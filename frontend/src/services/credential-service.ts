import apiClient from './api-client'
import type { Credential } from '@/types/api-types'

export const credentialService = {
  async list(): Promise<Credential[]> {
    const { data } = await apiClient.get<Credential[]>('/credentials')
    return data
  },
  async create(payload: Record<string, unknown>): Promise<Credential> {
    const { data } = await apiClient.post<Credential>('/credentials', payload)
    return data
  },
  async rotate(id: string, newValues: Record<string, unknown>): Promise<Credential> {
    const { data } = await apiClient.post<Credential>(`/credentials/${id}/rotate`, { new_values: newValues })
    return data
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/credentials/${id}`)
  },
}
