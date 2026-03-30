import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { integrationService } from '@/services/integration-service'
import { credentialService } from '@/services/credential-service'
import type { AppDef } from '@/data/app-catalog'

interface Props {
  app: AppDef
  onClose: () => void
  onSuccess?: (integrationId: string) => void
}

const inputStyle = {
  width: '100%', height: 32, padding: '0 10px',
  background: 'var(--bg-form)', border: '1px solid var(--border)',
  borderRadius: 'var(--radius)', fontSize: 13, color: 'var(--text-primary)', outline: 'none',
} as const

const labelStyle = {
  fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block', fontWeight: 500,
} as const

const AUTH_TYPE_MAP: Record<string, string> = {
  oauth2: 'oauth2', api_key: 'api_key', webhook: 'api_key',
}
const INTEG_TYPE_MAP: Record<string, string> = {
  oauth2: 'oauth2_app', api_key: 'rest_api', webhook: 'rest_api',
}

export function ConnectAppModal({ app, onClose, onSuccess }: Props) {
  const qc = useQueryClient()

  // Initialize field values from app.fields
  const initFields = Object.fromEntries(app.fields.map(f => [f.key, '']))
  const [name, setName] = useState(app.name)
  const [fields, setFields] = useState<Record<string, string>>(initFields)
  const [error, setError] = useState('')
  const [step, setStep] = useState<'form' | 'done'>('form')
  const [doneId, setDoneId] = useState('')

  const connectMut = useMutation({
    mutationFn: async () => {
      // Build credential secret from fields
      const primaryField = app.fields[0]
      const secret = fields[primaryField.key]

      // Credential values: all fields as key-value
      const credValues = Object.fromEntries(
        app.fields.map(f => [f.key, fields[f.key]])
      )

      // Create credential
      const cred = await credentialService.create({
        name: `${name} — ${app.name}`,
        type: AUTH_TYPE_MAP[app.authType] ?? 'api_key',
        values: credValues,
        secret,
      })

      // Create integration
      const integ = await integrationService.create({
        name,
        type: INTEG_TYPE_MAP[app.authType] ?? 'rest_api',
        auth_method: AUTH_TYPE_MAP[app.authType] ?? 'api_key',
        config: { base_url: app.baseUrl, timeout_ms: 10000, retry_count: 3 },
        credential_id: cred.id,
      })

      return integ.id
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      setDoneId(id)
      setStep('done')
      onSuccess?.(id)
    },
    onError: (e: Error) => setError(e.message),
  })

  const allFilled = name.trim() && app.fields.every(f => fields[f.key].trim())

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 480, display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: app.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: app.initials.length > 1 ? 12 : 16, fontWeight: 700, flexShrink: 0 }}>
            {app.initials}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Connect {app.name}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{app.tagline}</div>
          </div>
          <button className="hbtn" onClick={onClose} style={{ width: 28, height: 28 }}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 14, height: 14 }}><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        {step === 'done' ? (
          /* ── Done state ── */
          <div style={{ padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--success-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ width: 20, height: 20, color: 'var(--success)' }}><path d="M3 8l3 3 7-6"/></svg>
            </div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Connected!</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              <strong>{name}</strong> integration has been created.
              {app.authType === 'oauth2' && (
                <><br/>Go to the integration detail to complete OAuth2 authorization.</>
              )}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', padding: '6px 12px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)' }}>
              {window.location.origin}/api/v1/integrations/{doneId}/execute
            </div>
            <button className="btn btn-primary" style={{ height: 32, marginTop: 4 }} onClick={onClose}>Done</button>
          </div>
        ) : (
          /* ── Form state ── */
          <>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Integration name */}
              <div>
                <label style={labelStyle}>Integration Name</label>
                <input style={inputStyle} value={name} onChange={e => setName(e.target.value)} placeholder={`My ${app.name} Integration`} />
              </div>

              {/* Base URL (read-only info) */}
              <div>
                <label style={labelStyle}>Base URL</label>
                <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', background: 'var(--bg-elevated)', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, height: 32 }}>
                  {app.baseUrl}
                </div>
              </div>

              {/* App-specific required fields */}
              {app.fields.map(f => (
                <div key={f.key}>
                  <label style={labelStyle}>{f.label} *</label>
                  <input
                    style={{ ...inputStyle, fontFamily: f.key.includes('secret') || f.key.includes('key') ? 'JetBrains Mono, monospace' : undefined, fontSize: f.key.includes('secret') || f.key.includes('key') ? 12 : 13 }}
                    type={f.key.includes('secret') || f.key.includes('password') ? 'password' : 'text'}
                    value={fields[f.key]}
                    onChange={e => setFields(prev => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder={f.placeholder}
                  />
                  {f.hint && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{f.hint}</div>}
                </div>
              ))}

              {/* OAuth2 notice */}
              {app.authType === 'oauth2' && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', padding: '8px 12px', background: 'rgba(96,86,201,0.06)', border: '1px solid rgba(96,86,201,0.15)', borderRadius: 'var(--radius)', lineHeight: 1.55 }}>
                  After connecting, visit the integration detail page to complete OAuth2 authorization with {app.name}.
                </div>
              )}

              {error && <div style={{ fontSize: 12, color: 'var(--error)', padding: '8px 12px', background: 'var(--error-bg)', borderRadius: 'var(--radius)' }}>{error}</div>}
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={onClose}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ height: 32, minWidth: 100 }}
                disabled={!allFilled || connectMut.isPending}
                onClick={() => connectMut.mutate()}
              >
                {connectMut.isPending ? 'Connecting…' : `Connect ${app.name}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
