import apiClient from './api-client'
import type { WebhookEndpoint } from '@/types/api-types'

interface WebhookCreatedResponse extends WebhookEndpoint {
  secret: string
}

export const webhookService = {
  async list(): Promise<WebhookEndpoint[]> {
    const { data } = await apiClient.get<WebhookEndpoint[]>('/webhook-endpoints')
    return data
  },
  async create(payload: { name: string; integration_id?: string | null }): Promise<WebhookCreatedResponse> {
    const { data } = await apiClient.post<WebhookCreatedResponse>('/webhook-endpoints', payload)
    return data
  },
  async disable(id: string): Promise<void> {
    await apiClient.put(`/webhook-endpoints/${id}/disable`)
  },
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/webhook-endpoints/${id}`)
  },
}
