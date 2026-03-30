import apiClient from './api-client'
import type { PaginatedResponse, ExecutionLog, AuditLog } from '@/types/api-types'

export const logService = {
  async queryExecutionLogs(params: {
    integration_id?: string; status_filter?: number
    from_ts?: number; to_ts?: number; cursor?: string; limit?: number
  }): Promise<PaginatedResponse<ExecutionLog>> {
    const { data } = await apiClient.get('/logs/executions', { params })
    return data
  },
  async queryAuditLogs(params: {
    resource_type?: string; actor_id?: string; cursor?: string; limit?: number
  }): Promise<PaginatedResponse<AuditLog>> {
    const { data } = await apiClient.get('/logs/audit', { params })
    return data
  },
  async getStreamTicket(): Promise<{ ticket: string; expires_in: number }> {
    const { data } = await apiClient.post('/logs/stream-ticket')
    return data
  },
}
