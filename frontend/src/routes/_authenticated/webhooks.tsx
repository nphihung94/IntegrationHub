import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { webhookService } from '@/services/webhook-service'
import { integrationService } from '@/services/integration-service'
import { StatusBadge } from '@/components/ui/status-badge'
import type { WebhookEndpoint } from '@/types/api-types'
import { STATUS } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/webhooks')({
  component: WebhooksPage,
})

function inboundUrl(urlPath: string) {
  return `${window.location.origin}/webhooks/${urlPath}`
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button onClick={copy} className="btn-sm btn-stroked" style={{ fontSize: 10, padding: '0 8px', height: 22 }}>
      {copied ? '✓ Copied' : 'Copy'}
    </button>
  )
}

function CreateModal({ onClose, integrations }: { onClose: () => void; integrations: { id: string; name: string }[] }) {
  const qc = useQueryClient()
  const [name, setName] = useState('')
  const [integrationId, setIntegrationId] = useState('')
  const [created, setCreated] = useState<{ secret: string; url: string } | null>(null)
  const [error, setError] = useState('')

  const mut = useMutation({
    mutationFn: () => webhookService.create({ name, integration_id: integrationId || null }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['webhooks'] })
      setCreated({ secret: res.secret, url: inboundUrl(res.url_path) })
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 460, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>{created ? 'Endpoint Created' : 'New Webhook Endpoint'}</span>
          <button className="hbtn" onClick={onClose} style={{ width: 28, height: 28 }}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        {created ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>
              Save this secret now — it will <strong>not</strong> be shown again. Use it to verify <code>X-Hub-Signature-256</code> headers.
            </div>
            {[{ label: 'Inbound URL', val: created.url }, { label: 'Signing Secret', val: created.secret }].map(({ label, val }) => (
              <div key={label}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, fontWeight: 500 }}>{label}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
                  <code style={{ flex: 1, fontSize: 11, fontFamily: 'JetBrains Mono, monospace', wordBreak: 'break-all', color: label === 'Signing Secret' ? 'var(--accent)' : 'var(--text-secondary)' }}>{val}</code>
                  <CopyBtn text={val} />
                </div>
              </div>
            ))}
            <button className="btn btn-primary" style={{ height: 32, marginTop: 4 }} onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block', fontWeight: 500 }}>Name *</label>
                <input style={{ width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, outline: 'none' }}
                  value={name} onChange={e => setName(e.target.value)} placeholder="My Webhook" />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block', fontWeight: 500 }}>Linked Integration (optional)</label>
                <select style={{ width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, outline: 'none' }}
                  value={integrationId} onChange={e => setIntegrationId(e.target.value)}>
                  <option value="">— None —</option>
                  {integrations.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              {error && <div style={{ fontSize: 12, color: 'var(--error)', padding: '8px 10px', background: 'var(--error-bg)', borderRadius: 'var(--radius)' }}>{error}</div>}
            </div>
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary" style={{ height: 32, minWidth: 100 }} disabled={!name.trim() || mut.isPending} onClick={() => mut.mutate()}>
                {mut.isPending ? 'Creating…' : 'Create Endpoint'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function WebhooksPage() {
  const qc = useQueryClient()
  const [showCreate, setShowCreate] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const { data: webhooks = [], isLoading } = useQuery({ queryKey: ['webhooks'], queryFn: webhookService.list })
  const { data: integrations = [] } = useQuery({ queryKey: ['integrations'], queryFn: integrationService.list })

  const disableMut = useMutation({
    mutationFn: (id: string) => webhookService.disable(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['webhooks'] }),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => webhookService.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['webhooks'] }); setDeleteId(null) },
  })

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Webhooks</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Receive inbound HTTP events and route them to integrations.</div>
        </div>
        <button className="btn btn-primary" style={{ height: 30, fontSize: 12, padding: '0 14px' }} onClick={() => setShowCreate(true)}>+ New Endpoint</button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {isLoading ? (
          <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Loading…</div>
        ) : webhooks.length === 0 ? (
          <div style={{ padding: '60px 20px', textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12 }}>No webhook endpoints yet.</div>
            <button className="btn btn-primary" style={{ height: 32 }} onClick={() => setShowCreate(true)}>Create your first endpoint</button>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Status', 'Name', 'Inbound URL', 'Integration', 'Created', 'Actions'].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg-surface)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {webhooks.map((wh: WebhookEndpoint) => (
                <tr key={wh.id}>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}><StatusBadge status={wh.status} /></td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 13, fontWeight: 500 }}>{wh.name}</td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <code style={{ fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-secondary)', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>{inboundUrl(wh.url_path)}</code>
                      <CopyBtn text={inboundUrl(wh.url_path)} />
                    </div>
                  </td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 12, color: 'var(--text-muted)' }}>
                    {String((wh.integration_export as Record<string, unknown>)?.name ?? '—')}
                  </td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {new Date(wh.since * 1000).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {wh.status === STATUS.ACTIVE && (
                        <button className="btn-sm btn-stroked" style={{ fontSize: 11 }} onClick={() => disableMut.mutate(wh.id)}>Disable</button>
                      )}
                      <button className="btn-sm" style={{ fontSize: 11, color: 'var(--error)', background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius)', padding: '0 10px', height: 26, cursor: 'pointer' }} onClick={() => setDeleteId(wh.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreate && <CreateModal onClose={() => setShowCreate(false)} integrations={integrations.map(i => ({ id: i.id, name: i.name }))} />}

      {deleteId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 24, width: 360, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>Delete Endpoint?</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.6 }}>This will permanently delete the webhook endpoint. Any service sending payloads to this URL will stop being processed.</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={() => setDeleteId(null)}>Cancel</button>
              <button className="btn btn-primary" style={{ height: 32, background: 'var(--error)', minWidth: 80 }} onClick={() => deleteMut.mutate(deleteId!)} disabled={deleteMut.isPending}>
                {deleteMut.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
