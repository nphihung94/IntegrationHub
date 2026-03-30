/**
 * wizard-step-components.tsx
 * Individual step UI components for the New Integration wizard.
 * Steps: StepChooseApp, StepConfigure, StepDone, plus shared icons and StepIndicator.
 */
import { useState, useEffect, useRef } from 'react'
import { APP_CATALOG, type AppDef } from '@/data/app-catalog'
import { oauth2Service } from '@/services/oauth2-service'
import { credentialService } from '@/services/credential-service'
import { integrationService } from '@/services/integration-service'

// ── SVG icons ────────────────────────────────────────────────────────────────
export const SvgDocs = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="#4285F4" opacity=".2"/>
    <path d="M14 2v6h6M8 13h8M8 17h5" stroke="#4285F4" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
)
export const SvgSheets = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
    <rect x="3" y="3" width="18" height="18" rx="2" fill="#34A853" opacity=".2"/>
    <path d="M3 9h18M9 9v12M3 15h18" stroke="#34A853" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
)
export const SvgCopy = () => (
  <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <rect x="5" y="5" width="8" height="8" rx="1"/><path d="M3 11H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1"/>
  </svg>
)
export const SvgCheck = () => (
  <svg viewBox="0 0 16 16" width="32" height="32" fill="none" stroke="#6056C9" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="6"/><path d="M5 8l2 2 4-4"/>
  </svg>
)

export const APP_ICONS: Record<string, JSX.Element> = {
  google_docs: <SvgDocs />,
  google_sheets: <SvgSheets />,
}

// ── Step indicator ───────────────────────────────────────────────────────────
export function StepIndicator({ step }: { step: number }) {
  const steps = ['Choose App', 'Configure', 'Done']
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 20 }}>
      {steps.map((label, i) => {
        const active = i === step
        const done = i < step
        return (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {i > 0 && <div style={{ width: 24, height: 1, background: done ? '#6056C9' : 'var(--border)' }} />}
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%', fontSize: 11, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: active || done ? '#6056C9' : 'var(--bg-elevated)',
                color: active || done ? '#fff' : 'var(--text-muted)',
                border: `1.5px solid ${active || done ? '#6056C9' : 'var(--border)'}`,
              }}>{done ? '✓' : i + 1}</div>
              <span style={{ fontSize: 11, color: active ? '#6056C9' : 'var(--text-muted)', fontWeight: active ? 600 : 400 }}>{label}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ── Step 1: App picker ───────────────────────────────────────────────────────
export function StepChooseApp({ onSelect, onScratch }: { onSelect: (app: AppDef) => void; onScratch: () => void }) {
  const [hovered, setHovered] = useState<string | null>(null)
  return (
    <div>
      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>Pick an app or start from scratch.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <div onClick={onScratch} onMouseEnter={() => setHovered('scratch')} onMouseLeave={() => setHovered(null)}
          style={{ width: 120, padding: '14px 10px', borderRadius: 4, cursor: 'pointer', textAlign: 'center', border: `1.5px solid ${hovered === 'scratch' ? '#6056C9' : 'var(--border)'}`, background: 'var(--bg-elevated)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ fontSize: 22, lineHeight: 1 }}>+</div>
          <div style={{ fontSize: 12, fontWeight: 600 }}>From scratch</div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Custom REST API</div>
        </div>
        {APP_CATALOG.map((app) => (
          <div key={app.id} onClick={() => onSelect(app)} onMouseEnter={() => setHovered(app.id)} onMouseLeave={() => setHovered(null)}
            style={{ width: 120, padding: '14px 10px', borderRadius: 4, cursor: 'pointer', textAlign: 'center', border: `1.5px solid ${hovered === app.id ? '#6056C9' : 'var(--border)'}`, background: hovered === app.id ? 'rgba(96,86,201,0.05)' : 'var(--bg-surface)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            {APP_ICONS[app.id] ?? <div style={{ width: 28, height: 28 }} />}
            <div style={{ fontSize: 12, fontWeight: 600 }}>{app.name}</div>
            <span style={{ fontSize: 10, background: 'var(--bg-elevated)', borderRadius: 3, padding: '1px 6px', color: 'var(--text-muted)' }}>{app.category}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Step 2: OAuth2 configure ─────────────────────────────────────────────────
export function StepConfigure({ app, onDone, onBack }: { app: AppDef; onDone: (integrationId: string) => void; onBack: () => void }) {
  const [fields, setFields] = useState<Record<string, string>>({})
  const [name, setName] = useState(app.name)
  const [authStatus, setAuthStatus] = useState<'idle' | 'waiting' | 'exchanging' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const popupRef = useRef<Window | null>(null)
  const stateRef = useRef(Math.random().toString(36).slice(2))

  const redirectUri = `${window.location.origin}/oauth-callback`
  const clientId = fields['client_id'] ?? ''
  const clientSecret = fields['client_secret'] ?? ''
  const canAuthorize = clientId.trim() && clientSecret.trim() && name.trim()

  useEffect(() => {
    const handler = async (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const { code, state } = (e.data ?? {}) as { code?: string; state?: string }
      if (!code || state !== stateRef.current) return
      setAuthStatus('exchanging')
      try {
        const tokens = await oauth2Service.exchange({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri })
        const cred = await credentialService.create({ name: `${name} (OAuth2)`, type: 'oauth2', values: { access_token: tokens.access_token, refresh_token: tokens.refresh_token, client_id: clientId, client_secret: clientSecret } })
        const integration = await integrationService.create({ name, type: 'oauth2_app', auth_method: 'oauth2', credential_id: cred.id, config: { base_url: app.baseUrl, timeout_ms: 10000, retry_count: 3 } })
        onDone(integration.id)
      } catch {
        setAuthStatus('error')
        setErrorMsg('Authorization failed. Check credentials and try again.')
      }
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [clientId, clientSecret, name, redirectUri, app.baseUrl, onDone])

  const handleAuthorize = () => {
    popupRef.current = window.open(oauth2Service.buildAuthUrl(app, clientId, redirectUri, stateRef.current), 'oauth_popup', 'width=520,height=620,left=200,top=100')
    setAuthStatus('waiting')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--bg-elevated)', borderRadius: 4 }}>
        {APP_ICONS[app.id]}
        <div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{app.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{app.description}</div>
        </div>
      </div>
      <div>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Integration name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={app.name} />
      </div>
      {app.fields.map((f) => (
        <div key={f.key}>
          <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>{f.label}</label>
          <input type={f.key === 'client_secret' ? 'password' : 'text'} placeholder={f.placeholder} value={fields[f.key] ?? ''} onChange={(e) => setFields((prev) => ({ ...prev, [f.key]: e.target.value }))} />
          {f.hint && <p style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>{f.hint}</p>}
        </div>
      ))}
      {authStatus === 'error' && <p style={{ color: 'var(--error)', fontSize: 12 }}>{errorMsg}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button className="btn-sm btn-stroked" onClick={onBack} style={{ flex: '0 0 auto' }}>Back</button>
        <button className="btn btn-primary" style={{ flex: 1 }} disabled={!canAuthorize || authStatus === 'waiting' || authStatus === 'exchanging'} onClick={handleAuthorize}>
          {authStatus === 'waiting' ? 'Waiting for authorization…' : authStatus === 'exchanging' ? 'Connecting…' : 'Authorize with Google'}
        </button>
      </div>
    </div>
  )
}

// ── Step 3: Done ─────────────────────────────────────────────────────────────
export function StepDone({ integrationId, onClose }: { integrationId: string; onClose: () => void }) {
  const endpointUrl = `${window.location.origin}/api/v1/integrations/${integrationId}/execute`
  const [copied, setCopied] = useState(false)
  const handleCopy = () => navigator.clipboard.writeText(endpointUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '8px 0' }}>
      <SvgCheck />
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Integration ready</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Your backend-proxied endpoint is live.</div>
      </div>
      <div style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 4, padding: '10px 12px' }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 600 }}>ENDPOINT URL</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <code style={{ fontSize: 11, flex: 1, wordBreak: 'break-all', color: '#6056C9' }}>{endpointUrl}</code>
          <button onClick={handleCopy} style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: copied ? 'var(--success)' : 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 6px' }}>
            <SvgCopy />{copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, width: '100%' }}>
        <a href={`/integrations/${integrationId}`} style={{ flex: 1, textAlign: 'center', fontSize: 12, padding: '7px 0', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--text-secondary)', textDecoration: 'none' }}>View Integration</a>
        <button className="btn btn-primary" style={{ flex: 1 }} onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
