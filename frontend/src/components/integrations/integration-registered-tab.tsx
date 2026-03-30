import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { registrationService, type IntegrationRegistration, type RegistrationCreated } from '@/services/integration-registration-service'
import type { Integration } from '@/types/api-types'
import { STATUS } from '@/types/api-types'

interface Props {
  integration: Integration
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  return <button onClick={copy} className="btn-sm btn-stroked" style={{ fontSize: 10, padding: '0 8px', height: 22 }}>{copied ? '✓' : 'Copy'}</button>
}

function RegisterModal({ integration, onClose }: { integration: Integration; onClose: () => void }) {
  const qc = useQueryClient()
  const [appName, setAppName] = useState('')
  const [appUrl, setAppUrl] = useState('')
  const [description, setDescription] = useState('')
  const [created, setCreated] = useState<RegistrationCreated | null>(null)
  const [error, setError] = useState('')

  const mut = useMutation({
    mutationFn: () => registrationService.create(integration.id, { app_name: appName, app_url: appUrl || undefined, description: description || undefined }),
    onSuccess: (res) => { qc.invalidateQueries({ queryKey: ['registrations', integration.id] }); setCreated(res) },
    onError: (e: Error) => setError(e.message),
  })

  const inputStyle: React.CSSProperties = { width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, outline: 'none' }
  const labelStyle: React.CSSProperties = { fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block', fontWeight: 500 }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 480, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>{created ? 'Registration Created' : 'Register External App'}</span>
          <button className="hbtn" onClick={onClose} style={{ width: 28, height: 28 }}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        {created ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6, padding: '8px 12px', background: 'rgba(96,86,201,0.06)', border: '1px solid rgba(96,86,201,0.15)', borderRadius: 'var(--radius)' }}>
              Save this token now — it will <strong>not</strong> be shown again. External apps use it in the <code>X-Registration-Token</code> header.
            </div>
            {[
              { label: 'App Token', val: created.token, secret: true },
              { label: 'Integration Endpoint', val: `${window.location.origin}/api/v1/integrations/${integration.id}/execute`, secret: false },
            ].map(({ label, val, secret }) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontWeight: 500 }}>{label}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
                  <code style={{ flex: 1, fontSize: 11, fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all', color: secret ? 'var(--accent)' : 'var(--text-secondary)' }}>{val}</code>
                  <CopyBtn text={val} />
                </div>
              </div>
            ))}
            <button className="btn btn-primary" style={{ height: 32, marginTop: 4 }} onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div><label style={labelStyle}>App Name *</label><input style={inputStyle} value={appName} onChange={e => setAppName(e.target.value)} placeholder="My External App" /></div>
              <div><label style={labelStyle}>App URL (optional)</label><input style={inputStyle} value={appUrl} onChange={e => setAppUrl(e.target.value)} placeholder="https://myapp.example.com" /></div>
              <div>
                <label style={labelStyle}>Description (optional)</label>
                <textarea style={{ ...inputStyle, height: 64, padding: '8px 10px', resize: 'vertical', lineHeight: 1.5 }} value={description} onChange={e => setDescription(e.target.value)} placeholder="What this app does with the integration…" />
              </div>
              {error && <div style={{ fontSize: 12, color: 'var(--error)', padding: '8px 10px', background: 'var(--error-bg)', borderRadius: 'var(--radius)' }}>{error}</div>}
            </div>
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" style={{ height: 32, minWidth: 120 }} disabled={!appName.trim() || mut.isPending} onClick={() => mut.mutate()}>
                {mut.isPending ? 'Registering…' : 'Register App'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function IntegrationRegisteredTab({ integration }: Props) {
  const qc = useQueryClient()
  const [showRegister, setShowRegister] = useState(false)
  const [revokeId, setRevokeId] = useState<string | null>(null)

  const { data: registrations = [], isLoading } = useQuery({
    queryKey: ['registrations', integration.id],
    queryFn: () => registrationService.list(integration.id),
  })

  const revokeMut = useMutation({
    mutationFn: (id: string) => registrationService.revoke(integration.id, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['registrations', integration.id] }); setRevokeId(null) },
  })

  const active = registrations.filter(r => r.status === STATUS.ACTIVE)
  const revoked = registrations.filter(r => r.status !== STATUS.ACTIVE)

  return (
    <div>
      {/* Header row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Registered Apps</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>External apps authorized to call this integration via token auth.</div>
        </div>
        <button className="btn btn-primary" style={{ height: 30, fontSize: 12, padding: '0 14px' }} onClick={() => setShowRegister(true)}>+ Register App</button>
      </div>

      {/* Protocol box */}
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '14px 16px', marginBottom: 16 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10 }}>Integration Protocol</div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          External apps call the integration execute endpoint with their registration token:
        </div>
        <pre style={{ margin: '10px 0 4px', padding: '10px 14px', background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.6, overflow: 'auto' }}>
{`POST ${window.location.origin}/api/v1/integrations/${integration.id}/execute
X-Registration-Token: <your-app-token>
Content-Type: application/json

{
  "method": "POST",
  "path": "/your/endpoint",
  "payload": { "key": "value" }
}`}
        </pre>
      </div>

      {/* Active registrations */}
      {isLoading ? (
        <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Loading…</div>
      ) : (
        <>
          {active.length === 0 && (
            <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No active registrations. Register an external app to grant it access.
            </div>
          )}
          {active.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {active.map((r: IntegrationRegistration) => <RegistrationCard key={r.id} reg={r} onRevoke={() => setRevokeId(r.id)} />)}
            </div>
          )}
          {revoked.length > 0 && (
            <details style={{ marginTop: 8 }}>
              <summary style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer', userSelect: 'none' }}>
                {revoked.length} revoked registration{revoked.length !== 1 ? 's' : ''}
              </summary>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10, opacity: 0.6 }}>
                {revoked.map((r: IntegrationRegistration) => <RegistrationCard key={r.id} reg={r} />)}
              </div>
            </details>
          )}
        </>
      )}

      {showRegister && <RegisterModal integration={integration} onClose={() => setShowRegister(false)} />}

      {revokeId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 24, width: 360, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Revoke Access?</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>This will immediately invalidate the app's token. Calls using it will be rejected.</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={() => setRevokeId(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ height: 32, background: 'var(--error)', minWidth: 80 }} disabled={revokeMut.isPending} onClick={() => revokeMut.mutate(revokeId!)}>
                {revokeMut.isPending ? 'Revoking…' : 'Revoke'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function RegistrationCard({ reg, onRevoke }: { reg: IntegrationRegistration; onRevoke?: () => void }) {
  const isActive = reg.status === STATUS.ACTIVE
  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 32, height: 32, borderRadius: 8, background: isActive ? 'var(--accent-bg)' : 'var(--bg-elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <svg viewBox="0 0 16 16" fill="none" stroke={isActive ? 'var(--accent)' : 'var(--text-muted)'} strokeWidth="1.5" strokeLinecap="round" style={{ width: 14, height: 14 }}>
          <rect x="2" y="5" width="12" height="8" rx="1"/><path d="M5 5V4a3 3 0 0 1 6 0v1"/>
        </svg>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{reg.app_name}</span>
          <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 10, background: isActive ? 'rgba(34,197,94,0.1)' : 'var(--bg-elevated)', color: isActive ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
            {isActive ? 'active' : 'revoked'}
          </span>
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, display: 'flex', gap: 12 }}>
          {reg.app_url && <span>{reg.app_url}</span>}
          <span>Token: <code style={{ fontFamily: 'JetBrains Mono, monospace' }}>{reg.token_prefix}••••••••</code></span>
          {reg.last_used && <span>Last used {new Date(reg.last_used * 1000).toLocaleDateString()}</span>}
          <span>Registered {new Date(reg.since * 1000).toLocaleDateString()}</span>
        </div>
        {reg.description && <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>{reg.description}</div>}
      </div>
      {isActive && onRevoke && (
        <button className="btn-sm" style={{ fontSize: 11, color: 'var(--error)', background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius)', padding: '0 10px', height: 26, cursor: 'pointer', flexShrink: 0 }} onClick={onRevoke}>
          Revoke
        </button>
      )}
    </div>
  )
}
