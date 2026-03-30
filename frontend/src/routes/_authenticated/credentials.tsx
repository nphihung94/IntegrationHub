import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { credentialService } from '@/services/credential-service'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { SkeletonRow } from '@/components/ui/skeleton-loader'
import { STATUS } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/credentials')({
  component: CredentialsPage,
})

const EMPTY_FORM = { name: '', type: 'api_key', secret: '' }

const TYPE_FIELD_LABEL: Record<string, string> = {
  api_key: 'API Key Value', jwt: 'Signing Key', oauth2: 'Access Token',
  basic: 'Password (format: user:pass)', custom: 'Secret Value',
}
const TYPE_PLACEHOLDER: Record<string, string> = {
  api_key: 'sk_live_••••••••', jwt: 'HS256 signing key…',
  oauth2: 'ya29.••••••••', basic: 'user:password',
  custom: '••••••••',
}
const buildValues = (type: string, secret: string): Record<string, unknown> => {
  if (type === 'basic') {
    const idx = secret.indexOf(':')
    return { username: idx >= 0 ? secret.slice(0, idx) : secret, password: idx >= 0 ? secret.slice(idx + 1) : '' }
  }
  if (type === 'oauth2') return { access_token: secret }
  if (type === 'jwt') return { signing_key: secret }
  return { api_key: secret }
}

const SvgLock = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
    <rect x="3" y="6" width="10" height="7" rx="1"/><path d="M5 6V5a3 3 0 0 1 6 0v1"/>
  </svg>
)
const SvgKey = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
    <circle cx="6" cy="8" r="3"/><path d="M9 8h5M12 7v2"/>
  </svg>
)
const SvgOAuth = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
    <path d="M13 7A5 5 0 1 0 8 13M11 7h4V3"/>
  </svg>
)
const SvgClock = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
    <circle cx="8" cy="8" r="5"/><path d="M8 5v3l2 2"/>
  </svg>
)
const SvgUser = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 16, height: 16 }}>
    <circle cx="8" cy="5" r="3"/><path d="M2 14c0-3.3 2.7-6 6-6s6 2.7 6 6"/>
  </svg>
)
const SvgRotate = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 13, height: 13 }}>
    <path d="M2 8a6 6 0 0 1 10-4.5M14 8a6 6 0 0 1-10 4.5M12 3.5V7h-3.5"/>
  </svg>
)
const SvgPlus = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 14, height: 14 }}>
    <path d="M8 3v10M3 8h10"/>
  </svg>
)
const SvgDotsH = () => (
  <svg viewBox="0 0 16 16" fill="none" style={{ width: 14, height: 14 }}>
    <circle cx="4" cy="8" r=".9" fill="currentColor"/>
    <circle cx="8" cy="8" r=".9" fill="currentColor"/>
    <circle cx="12" cy="8" r=".9" fill="currentColor"/>
  </svg>
)

const CRED_ICON: Record<string, { bg: string; color: string; Icon: () => JSX.Element }> = {
  api_key: { bg: 'rgba(96,86,201,0.12)', color: 'var(--accent)', Icon: SvgKey },
  oauth2:  { bg: 'var(--success-bg)',    color: 'var(--success)', Icon: SvgOAuth },
  jwt:     { bg: 'var(--warning-bg)',    color: 'var(--warning)', Icon: SvgClock },
  basic:   { bg: 'var(--info-bg)',       color: 'var(--info)',    Icon: SvgUser },
  custom:  { bg: 'var(--accent-bg)',     color: 'var(--accent)',  Icon: SvgKey },
}

const MASKED_VALUE: Record<string, string> = {
  api_key: 'sk_live_••••••••••••••••••••••••',
  oauth2:  'access: ••••••••••••  refresh: ••••••••••••',
  jwt:     'signing_key: ••••••••••••••••••••••••',
  basic:   'user: ••••••  password: ••••••••••••••••',
  custom:  '••••••••••••••••••••••••',
}

function CredentialsPage() {
  const qc = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [rotateId, setRotateId] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [rotateSecret, setRotateSecret] = useState('')
  const [rotateType, setRotateType] = useState('api_key')
  const [submitError, setSubmitError] = useState('')

  const { data: creds = [], isLoading } = useQuery({
    queryKey: ['credentials'],
    queryFn: () => credentialService.list(),
  })

  const createMut = useMutation({
    mutationFn: () => credentialService.create({
      name: form.name, type: form.type,
      values: buildValues(form.type, form.secret),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['credentials'] })
      setCreateOpen(false)
      setForm(EMPTY_FORM)
      setSubmitError('')
    },
    onError: () => setSubmitError('Failed to save credential'),
  })

  const rotateMut = useMutation({
    mutationFn: () => credentialService.rotate(rotateId!, buildValues(rotateType, rotateSecret)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['credentials'] })
      setRotateId(null)
      setRotateSecret('')
      setSubmitError('')
    },
    onError: () => setSubmitError('Failed to rotate credential'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => credentialService.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['credentials'] }),
  })

  return (
    <div style={{ overflowY: 'auto', flex: 1 }}>
      {/* Page toolbar */}
      <div style={{
        padding: '12px 20px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', flexShrink: 0,
      }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em' }}>Credentials</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1, display: 'flex', alignItems: 'center', gap: 5 }}>
            <SvgLock />
            AES-256-GCM encrypted &middot; {creds.length} credential{creds.length !== 1 ? 's' : ''}
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <SvgPlus /> Add Credential
        </button>
      </div>
      <div style={{ padding: 20 }}>

      {/* Security banner */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
        background: 'rgba(5,150,105,0.06)', border: '1px solid rgba(5,150,105,0.2)',
        borderRadius: 'var(--radius)', marginBottom: 20, fontSize: 12, color: 'var(--success)',
      }}>
        <SvgLock />
        All credentials are encrypted with AES-256-GCM before storage. Raw values are never persisted in plain text.
      </div>

      {/* Credential list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {isLoading && [1, 2, 3].map((i) => <SkeletonRow key={i} cols={4} />)}
        {creds.map((cred) => {
          const { bg, color, Icon } = CRED_ICON[cred.type] ?? CRED_ICON.custom
          const maskedVal = MASKED_VALUE[cred.type] ?? '•'.repeat(24)
          const isActive = cred.status === STATUS.ACTIVE
          const isError = cred.status === STATUS.ERROR
          return (
            <div key={cred.id} style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px',
              background: 'var(--bg-surface)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)',
            }}>
              <div style={{
                width: 34, height: 34, borderRadius: 'var(--radius)', flexShrink: 0,
                background: bg, color, display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{cred.name}</span>
                  <span className="badge badge-type">{cred.type}</span>
                  <span className={`badge ${isActive ? 'badge-active' : isError ? 'badge-error' : 'badge-warning'}`}>
                    {isActive ? 'active' : isError ? 'error' : 'expired'}
                  </span>
                  {isActive && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10, color: 'var(--success)', opacity: 0.7 }}>
                      <SvgLock /> encrypted
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.03em' }}>
                  {maskedVal}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                  v{cred.key_version} &middot; Created {new Date(cred.since * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {isActive ? (
                  <button className="btn-sm btn-stroked" onClick={() => { setRotateId(cred.id); setRotateType(cred.type); setRotateSecret(''); setSubmitError('') }}>
                    <SvgRotate /> Rotate
                  </button>
                ) : (
                  <button className="btn btn-primary" style={{ height: 28, fontSize: 12 }}
                    onClick={() => { setRotateId(cred.id); setRotateType(cred.type); setRotateSecret(''); setSubmitError('') }}>
                    Renew
                  </button>
                )}
                <button className="hbtn" title="More options"
                  onClick={() => { if (confirm('Delete this credential?')) deleteMut.mutate(cred.id) }}>
                  <SvgDotsH />
                </button>
              </div>
            </div>
          )
        })}
        {!isLoading && creds.length === 0 && (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No credentials yet. Add one to get started.
          </div>
        )}
      </div>
      </div>

      {/* Add Credential Modal */}
      <ModalDialog open={createOpen} onClose={() => { setCreateOpen(false); setSubmitError('') }} title="Add Credential">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
            background: 'rgba(5,150,105,0.06)', border: '1px solid rgba(5,150,105,0.2)',
            borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--success)',
          }}>
            <SvgLock /> Values encrypted with AES-256-GCM. Never retrievable in plain text.
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Name</label>
            <input placeholder="e.g. Stripe Production" value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, secret: '' })}>
              <option value="api_key">API Key</option>
              <option value="jwt">JWT Signing Key</option>
              <option value="oauth2">OAuth2</option>
              <option value="basic">Basic Auth</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {TYPE_FIELD_LABEL[form.type] ?? 'Secret Value'}
            </label>
            <input type="password" placeholder={TYPE_PLACEHOLDER[form.type] ?? '••••••••'}
              value={form.secret} onChange={(e) => setForm({ ...form, secret: e.target.value })} />
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
              You will not be able to retrieve this value after saving.
            </div>
          </div>
          {submitError && <p style={{ color: 'var(--error)', fontSize: 12, margin: 0 }}>{submitError}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <button className="btn-sm btn-stroked" onClick={() => { setCreateOpen(false); setSubmitError('') }}>Cancel</button>
            <button className="btn btn-primary" onClick={() => createMut.mutate()} disabled={createMut.isPending || !form.name || !form.secret}>
              {createMut.isPending ? 'Saving…' : 'Encrypt & Save'}
            </button>
          </div>
        </div>
      </ModalDialog>

      {/* Rotate Modal */}
      <ModalDialog open={rotateId !== null} onClose={() => { setRotateId(null); setSubmitError('') }} title="Rotate Credential">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
            Enter the new secret value. The key version will increment automatically.
          </p>
          <div>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {TYPE_FIELD_LABEL[rotateType] ?? 'New Secret Value'}
            </label>
            <input type="password" placeholder={TYPE_PLACEHOLDER[rotateType] ?? '••••••••'}
              value={rotateSecret} onChange={(e) => setRotateSecret(e.target.value)} />
          </div>
          {submitError && <p style={{ color: 'var(--error)', fontSize: 12, margin: 0 }}>{submitError}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <button className="btn-sm btn-stroked" onClick={() => { setRotateId(null); setSubmitError('') }}>Cancel</button>
            <button className="btn btn-primary" onClick={() => rotateMut.mutate()} disabled={rotateMut.isPending || !rotateSecret}>
              {rotateMut.isPending ? 'Rotating…' : 'Rotate Secret'}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  )
}
