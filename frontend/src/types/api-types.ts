export interface User {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  is_verified: boolean
  status: number
}

export interface Workspace {
  id: string
  name: string
  slug: string
  owner_id: string
  plan: string
  status: number
  since: number
}

export interface Integration {
  id: string
  workspace_id: string
  name: string
  description: string | null
  type: string
  auth_method: string
  config: Record<string, unknown>
  credential_id: string | null
  credential_export: Record<string, unknown>
  data: Record<string, unknown>
  status: number
  since: number
  last_update: number
}

export interface Credential {
  id: string
  workspace_id: string
  name: string
  type: string
  status: number
  key_version: number
  metadata: Record<string, unknown>
  since: number
  last_update: number
}

export interface WebhookEndpoint {
  id: string
  workspace_id: string
  name: string
  url_path: string
  integration_export: Record<string, unknown>
  status: number
  since: number
}

export interface ExecutionLog {
  id: string
  workspace_id: string
  integration_id: string | null
  integration_export: Record<string, unknown>
  registration_id: string | null
  triggered_by: string
  method: string | null
  url: string | null
  request_headers: unknown
  request_body: unknown
  response_status: number | null
  response_headers: unknown
  response_body: unknown
  duration_ms: number | null
  status: number
  error_message: string | null
  since: number
}

export interface AuditLog {
  id: string
  workspace_id: string
  actor_id: string | null
  actor_export: Record<string, unknown>
  action: string
  resource_type: string
  resource_id: string | null
  diff: unknown
  since: number
}

export interface PaginatedResponse<T> {
  items: T[]
  next_cursor: string | null
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
}

export const STATUS = {
  PENDING: 0, ACTIVE: 1, PAUSED: -1, ERROR: -2, DONE: 10, FAILED: -10,
} as const
