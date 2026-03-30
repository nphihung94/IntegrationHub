import apiClient from './api-client'
import type { ExecutionLog } from '@/types/api-types'

export interface IntegrationRegistration {
  id: string
  integration_id: string
  workspace_id: string
  app_name: string
  app_url: string | null
  description: string | null
  token_prefix: string
  status: number
  since: number
  last_used: number | null
  // Populated on workspace-wide list
  integration_name: string | null
}

export interface RegistrationCreated extends IntegrationRegistration {
  /** Plaintext token — returned once at creation, never stored. */
  token: string
}

export const registrationService = {
  async list(integrationId: string): Promise<IntegrationRegistration[]> {
    const { data } = await apiClient.get<IntegrationRegistration[]>(
      `/integrations/${integrationId}/registrations`
    )
    return data
  },

  async create(
    integrationId: string,
    payload: { app_name: string; app_url?: string; description?: string }
  ): Promise<RegistrationCreated> {
    const { data } = await apiClient.post<RegistrationCreated>(
      `/integrations/${integrationId}/registrations`,
      payload
    )
    return data
  },

  async revoke(integrationId: string, registrationId: string): Promise<void> {
    await apiClient.delete(`/integrations/${integrationId}/registrations/${registrationId}`)
  },

  async listAll(): Promise<IntegrationRegistration[]> {
    const { data } = await apiClient.get<IntegrationRegistration[]>('/registrations')
    return data
  },

  async getLogs(registrationId: string, limit = 50): Promise<ExecutionLog[]> {
    const { data } = await apiClient.get<ExecutionLog[]>(
      `/registrations/${registrationId}/logs`,
      { params: { limit } }
    )
    return data
  },
}
