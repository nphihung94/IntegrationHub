import apiClient from './api-client'
import type { Integration } from '@/types/api-types'

export const integrationService = {
  async list(): Promise<Integration[]> {
    const { data } = await apiClient.get<Integration[]>('/integrations')
    return data
  },
  async getById(id: string): Promise<Integration> {
    const { data } = await apiClient.get<Integration>(`/integrations/${id}`)
    return data
  },
  async create(payload: Record<string, unknown>): Promise<Integration> {
    const { data } = await apiClient.post<Integration>('/integrations', payload)
    return data
  },
  async update(id: string, payload: Record<string, unknown>): Promise<Integration> {
    const { data } = await apiClient.put<Integration>(`/integrations/${id}`, payload)
    return data
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/integrations/${id}`)
  },
  async execute(id: string, payload: Record<string, unknown>): Promise<unknown> {
    const { data } = await apiClient.post(`/integrations/${id}/execute`, payload)
    return data
  },
  async pause(id: string): Promise<Integration> {
    const { data } = await apiClient.post<Integration>(`/integrations/${id}/pause`)
    return data
  },
  async resume(id: string): Promise<Integration> {
    const { data } = await apiClient.post<Integration>(`/integrations/${id}/resume`)
    return data
  },
}
