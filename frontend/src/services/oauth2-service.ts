import apiClient from './api-client'
import type { AppDef } from '@/data/app-catalog'

interface ExchangePayload {
  code: string
  client_id: string
  client_secret: string
  redirect_uri: string
}

interface ExchangeResponse {
  access_token: string
  refresh_token: string | null
  expires_in: number
  token_type: string
}

export const oauth2Service = {
  async exchange(payload: ExchangePayload): Promise<ExchangeResponse> {
    const { data } = await apiClient.post<ExchangeResponse>('/oauth2/exchange', payload)
    return data
  },

  buildAuthUrl(app: AppDef, clientId: string, redirectUri: string, state: string): string {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: (app.scopes ?? []).join(' '),
      access_type: 'offline',
      prompt: 'consent',
      state,
    })
    return `${app.oauthAuthUrl}?${params}`
  },
}
