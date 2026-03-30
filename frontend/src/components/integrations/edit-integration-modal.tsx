import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { integrationService } from '@/services/integration-service'
import { credentialService } from '@/services/credential-service'
import type { Integration } from '@/types/api-types'

interface Props {
  integration: Integration
  onClose: () => void
}

const TYPES = ['rest_api', 'oauth2_app', 'webhook_outbound', 'internal'] as const
const AUTH_METHODS = ['api_key', 'oauth2', 'basic', 'jwt', 'none'] as const

const inputStyle = {
  width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)',
  border: '1px solid var(--border)', borderRadius: 'var(--radius)',
  fontSize: 13, color: 'var(--text-primary)', outline: 'none',
} as const

const labelStyle = {
  fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block',
} as const

export function EditIntegrationModal({ integration, onClose }: Props) {
  const qc = useQueryClient()
  const cfg = integration.config as Record<string, unknown>

  const [form, setForm] = useState({
    name: integration.name,
    description: integration.description ?? '',
    type: integration.type,
    auth_method: integration.auth_method,
    base_url: (cfg.base_url as string) ?? '',
    timeout_ms: String((cfg.timeout_ms as number) ?? 10000),
    retry_count: String((cfg.retry_count as number) ?? 3),
    credential_id: integration.credential_id ?? '',
  })
  const [error, setError] = useState('')

  const { data: credentials = [] } = useQuery({
    queryKey: ['credentials'],
    queryFn: () => credentialService.list(),
  })

  const updateMut = useMutation({
    mutationFn: () => integrationService.update(integration.id, {
      name: form.name,
      description: form.description || null,
      config: {
        base_url: form.base_url,
        timeout_ms: Number(form.timeout_ms),
        retry_count: Number(form.retry_count),
      },
      credential_id: form.credential_id || null,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      qc.invalidateQueries({ queryKey: ['integrations', integration.id] })
      onClose()
    },
    onError: (e: Error) => setError(e.message),
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 520, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>Edit Integration</span>
          <button className="hbtn" onClick={onClose} style={{ width: 28, height: 28 }}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 14, height: 14 }}><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Name */}
          <div>
            <label style={labelStyle}>Name *</label>
            <input style={inputStyle} value={form.name} onChange={e => set('name', e.target.value)} placeholder="Integration name" />
          </div>

          {/* Description */}
          <div>
            <label style={labelStyle}>Description</label>
            <input style={inputStyle} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional description" />
          </div>

          {/* Type + Auth row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Type</label>
              <select style={{ ...inputStyle, height: 32 }} value={form.type} onChange={e => set('type', e.target.value)}>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Auth Method</label>
              <select style={{ ...inputStyle, height: 32 }} value={form.auth_method} onChange={e => set('auth_method', e.target.value)}>
                {AUTH_METHODS.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>

          {/* Base URL */}
          <div>
            <label style={labelStyle}>Base URL *</label>
            <input style={inputStyle} value={form.base_url} onChange={e => set('base_url', e.target.value)} placeholder="https://api.example.com/v1" />
          </div>

          {/* Timeout + Retry row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Timeout (ms)</label>
              <input style={inputStyle} type="number" value={form.timeout_ms} onChange={e => set('timeout_ms', e.target.value)} min={1000} step={1000} />
            </div>
            <div>
              <label style={labelStyle}>Retry Count</label>
              <input style={inputStyle} type="number" value={form.retry_count} onChange={e => set('retry_count', e.target.value)} min={0} max={10} />
            </div>
          </div>

          {/* Credential */}
          <div>
            <label style={labelStyle}>Credential</label>
            <select style={{ ...inputStyle, height: 32 }} value={form.credential_id} onChange={e => set('credential_id', e.target.value)}>
              <option value="">— None —</option>
              {credentials.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
            </select>
          </div>

          {error && <div style={{ fontSize: 12, color: 'var(--error)', padding: '8px 12px', background: 'var(--error-bg)', borderRadius: 'var(--radius)' }}>{error}</div>}
        </div>

        <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn-sm btn-stroked" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            style={{ height: 32 }}
            disabled={!form.name || !form.base_url || updateMut.isPending}
            onClick={() => updateMut.mutate()}
          >
            {updateMut.isPending ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}
