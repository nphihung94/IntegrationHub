import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { integrationService } from '@/services/integration-service'
import { logService } from '@/services/log-service'
import { STATUS } from '@/types/api-types'
import type { ExecutionLog } from '@/types/api-types'
import { EditIntegrationModal } from '@/components/integrations/edit-integration-modal'
import { ExecuteIntegrationModal } from '@/components/integrations/execute-integration-modal'
import { IntegrationPlaygroundTab } from '@/components/integrations/integration-playground-tab'
import { IntegrationRegisteredTab } from '@/components/integrations/integration-registered-tab'
import { APP_CATALOG } from '@/data/app-catalog'

export const Route = createFileRoute('/_authenticated/integrations/$integrationId')({
  component: IntegrationDetailPage,
})

const TABS = ['overview', 'history', 'playground', 'registered', 'configuration'] as const
type Tab = typeof TABS[number]

const SvgIntegration = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 20, height: 20 }}>
    <path d="M2 8h4M10 8h4M6 5l-2 3 2 3M10 5l2 3-2 3"/>
  </svg>
)
const SvgClose = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 15, height: 15 }}>
    <path d="M4 4l8 8M12 4l-8 8"/>
  </svg>
)

function statusLabel(s: number) {
  if (s === STATUS.DONE || s === STATUS.ACTIVE) return 'success'
  if (s === STATUS.FAILED) return 'failed'
  if (s === STATUS.ERROR) return 'error'
  if (s === STATUS.PAUSED) return 'timeout'
  return 'pending'
}
function statusDotColor(s: number) {
  if (s === STATUS.DONE || s === STATUS.ACTIVE) return 'var(--success)'
  if (s === STATUS.FAILED || s === STATUS.ERROR) return 'var(--error)'
  if (s === STATUS.PAUSED) return 'var(--warning)'
  return 'var(--text-muted)'
}

function IntegrationDetailPage() {
  const { integrationId } = Route.useParams()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>('overview')
  const [drawer, setDrawer] = useState<ExecutionLog | null>(null)
  const [showEdit, setShowEdit] = useState(false)
  const [showExecute, setShowExecute] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const { data: integration, isLoading } = useQuery({
    queryKey: ['integrations', integrationId],
    queryFn: () => integrationService.getById(integrationId),
  })

  const { data: logsData } = useQuery({
    queryKey: ['logs', 'executions', integrationId],
    queryFn: () => logService.queryExecutionLogs({ integration_id: integrationId, limit: 50 }),
  })

  const pauseMut = useMutation({
    mutationFn: () => integration!.status === STATUS.ACTIVE
      ? integrationService.pause(integrationId)
      : integrationService.resume(integrationId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['integrations', integrationId] }),
  })

  const deleteMut = useMutation({
    mutationFn: () => integrationService.delete(integrationId),
    onSuccess: () => navigate({ to: '/integrations' }),
  })

  if (isLoading) return <div style={{ color: 'var(--text-muted)', padding: 24, flex: 1 }}>Loading…</div>
  if (!integration) return <div style={{ color: 'var(--error)', padding: 24, flex: 1 }}>Integration not found</div>

  const logs = logsData?.items ?? []
  const successCount = logs.filter(l => l.status === STATUS.DONE || l.status === STATUS.ACTIVE).length
  const errorCount = logs.filter(l => l.status === STATUS.FAILED || l.status === STATUS.ERROR).length
  const successRate = logs.length > 0 ? ((successCount / logs.length) * 100).toFixed(1) : '—'
  const avgDur = logs.length > 0 && logs.some(l => l.duration_ms != null)
    ? Math.round(logs.reduce((a, l) => a + (l.duration_ms ?? 0), 0) / logs.filter(l => l.duration_ms != null).length)
    : null
  const cfg = integration.config as Record<string, unknown>
  const credName = (integration.credential_export as Record<string, unknown>)?.name as string | undefined
  // Match to app catalog by base_url prefix for playground
  const matchedApp = APP_CATALOG.find(a => {
    const base = cfg.base_url as string | undefined
    return base && (base.startsWith(a.baseUrl) || a.baseUrl.startsWith(base.split('/').slice(0, 3).join('/')))
  }) ?? null

  const isPaused = integration.status === STATUS.PAUSED
  const card: React.CSSProperties = {
    flex: 1, background: 'var(--bg-surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', padding: '16px 20px',
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Cover */}
      <div style={{ padding: '16px 20px 0', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
          <Link to="/integrations" style={{ color: 'var(--text-muted)' }}>Integrations</Link>
          <span style={{ opacity: 0.4 }}>/</span>
          <span style={{ color: 'var(--text-secondary)' }}>{integration.name}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          <div style={{ width: 40, height: 40, borderRadius: 'var(--radius)', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'var(--accent)' }}>
            <SvgIntegration />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              {integration.name}
              <span className="badge badge-active" style={{ fontSize: 10 }}>{integration.type}</span>
              <span className={`badge ${integration.status === STATUS.ACTIVE ? 'badge-active' : integration.status === STATUS.ERROR ? 'badge-error' : 'badge-warning'}`} style={{ fontSize: 10 }}>
                {integration.status === STATUS.ACTIVE ? 'active' : integration.status === STATUS.ERROR ? 'error' : integration.status === STATUS.PAUSED ? 'paused' : 'inactive'}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 8 }}>
              {credName && <><span>Credential: {credName}</span><span>·</span></>}
              <span>Auth: {integration.auth_method}</span>
              {cfg.base_url != null && <><span>·</span><span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>{String(cfg.base_url)}</span></>}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-sm btn-stroked" onClick={() => setShowEdit(true)}>Edit</button>
            <button
              className="btn-sm btn-stroked"
              onClick={() => pauseMut.mutate()}
              disabled={pauseMut.isPending}
            >
              {pauseMut.isPending ? '…' : isPaused ? 'Resume' : 'Pause'}
            </button>
            <button className="btn-sm btn-stroked" style={{ color: 'var(--error)', borderColor: 'rgba(220,38,38,0.3)' }} onClick={() => setConfirmDelete(true)}>Delete</button>
            <button className="btn btn-primary" style={{ height: 32 }} onClick={() => setShowExecute(true)}>
              ▶ Execute
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 0 }}>
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '10px 16px', fontSize: 13, fontWeight: tab === t ? 600 : 500,
              color: tab === t ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'none', cursor: 'pointer',
            }}>
              {t === 'history' ? 'Execution History' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20, marginRight: drawer ? 480 : 0, transition: 'margin-right 0.15s' }}>

        {tab === 'overview' && (
          <>
            <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
              <div style={card}><div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Total Executions</div><div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{logs.length || '—'}</div><div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Last 30 days</div></div>
              <div style={card}><div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Success Rate</div><div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', color: logs.length ? 'var(--success)' : undefined }}>{logs.length ? `${successRate}%` : '—'}</div><div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{errorCount} failed</div></div>
              <div style={card}><div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Avg Duration</div><div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{avgDur != null ? `${avgDur}ms` : '—'}</div><div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>p50</div></div>
              <div style={card}><div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Errors (7d)</div><div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', color: errorCount > 0 ? 'var(--error)' : undefined }}>{errorCount || '—'}</div><div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{errorCount > 0 ? 'needs attention' : 'all clear'}</div></div>
            </div>
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', marginBottom: 16 }}>
              <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Configuration</span>
                <button className="btn-sm btn-ghost" onClick={() => setShowEdit(true)}>Edit</button>
              </div>
              <div style={{ padding: '16px 20px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {cfg.base_url != null && <ConfigField label="Base URL" value={String(cfg.base_url)} mono />}
                <ConfigField label="Auth Method" value={integration.auth_method} />
                {credName && <ConfigField label="Credential" value={credName} />}
                <ConfigField label="Type" value={integration.type} />
                {cfg.timeout_ms != null && <ConfigField label="Timeout" value={`${String(cfg.timeout_ms)}ms`} mono />}
                {cfg.retry_count != null && <ConfigField label="Retry Count" value={String(cfg.retry_count)} />}
              </div>
            </div>
            <ExecTable logs={logs.slice(0, 10)} selected={drawer} onSelect={setDrawer} />
          </>
        )}

        {tab === 'history' && (
          <ExecTable logs={logs} selected={drawer} onSelect={setDrawer} />
        )}

        {tab === 'playground' && (
          <IntegrationPlaygroundTab integration={integration} app={matchedApp} />
        )}

        {tab === 'registered' && (
          <IntegrationRegisteredTab integration={integration} />
        )}

        {tab === 'configuration' && (
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              {Object.entries(cfg).map(([k, v]) => (
                <ConfigField key={k} label={k} value={v != null ? String(v) : '—'} mono={typeof v !== 'boolean'} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Execution drawer */}
      {drawer && (
        <div style={{ position: 'fixed', top: 42, right: 0, bottom: 0, width: 480, background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 50 }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusDotColor(drawer.status), display: 'inline-block' }} />
              Execution Detail
              {drawer.response_status && <span className={`badge ${drawer.response_status < 400 ? 'badge-active' : 'badge-error'}`} style={{ fontSize: 10 }}>{drawer.response_status}</span>}
            </div>
            <button className="hbtn" onClick={() => setDrawer(null)}><SvgClose /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
            <DrawerSection title="Request">
              {drawer.method && <KV k="Method" v={drawer.method} />}
              {drawer.url && <KV k="URL" v={drawer.url} mono />}
              <KV k="Triggered by" v={drawer.triggered_by} />
              {drawer.duration_ms != null && <KV k="Duration" v={`${drawer.duration_ms}ms`} mono />}
              <KV k="Time" v={new Date(drawer.since * 1000).toLocaleString()} />
            </DrawerSection>
            {drawer.request_body != null && (
              <DrawerSection title="Request Body">
                <CodeBlock>{JSON.stringify(drawer.request_body as object, null, 2)}</CodeBlock>
              </DrawerSection>
            )}
            <DrawerSection title={`Response · ${drawer.response_status ?? '—'} · ${drawer.duration_ms != null ? `${drawer.duration_ms}ms` : '—'}`}>
              {drawer.error_message
                ? <div style={{ background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius)', padding: 12, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--error)' }}>{drawer.error_message}</div>
                : drawer.response_body != null
                  ? <CodeBlock>{JSON.stringify(drawer.response_body as object, null, 2)}</CodeBlock>
                  : <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No response body</span>
              }
            </DrawerSection>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 360, padding: 24 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Delete Integration</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
              Permanently delete <strong>{integration.name}</strong>? This cannot be undone.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={() => setConfirmDelete(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ height: 32, background: 'var(--error)', opacity: deleteMut.isPending ? 0.7 : 1 }}
                disabled={deleteMut.isPending}
                onClick={() => deleteMut.mutate()}
              >
                {deleteMut.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showEdit && <EditIntegrationModal integration={integration} onClose={() => setShowEdit(false)} />}
      {showExecute && <ExecuteIntegrationModal integration={integration} onClose={() => setShowExecute(false)} />}
    </div>
  )
}

function ExecTable({ logs, selected, onSelect }: { logs: ExecutionLog[]; selected: ExecutionLog | null; onSelect: (l: ExecutionLog | null) => void }) {
  const th: React.CSSProperties = { padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }
  const td: React.CSSProperties = { padding: '10px 16px', fontSize: 12, borderBottom: '1px solid rgba(0,0,0,0.05)', verticalAlign: 'middle' }
  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Recent Executions</span>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: 'var(--bg-elevated)' }}>
            {['Status', 'Method', 'URL', 'Code', 'Duration', 'Triggered by', 'Time'].map(h => (
              <th key={h} style={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {logs.map(log => {
            const isSelected = selected?.id === log.id
            return (
              <tr key={log.id} onClick={() => onSelect(isSelected ? null : log)} style={{ cursor: 'pointer', background: isSelected ? 'var(--accent-bg)' : undefined }}>
                <td style={td}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusDotColor(log.status), flexShrink: 0 }} />
                    <span>{statusLabel(log.status)}</span>
                  </div>
                </td>
                <td style={td}>
                  {log.method && <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 6px', borderRadius: 10, fontFamily: 'JetBrains Mono, monospace', background: log.method === 'GET' ? 'rgba(56,189,248,0.1)' : 'rgba(34,197,94,0.1)', color: log.method === 'GET' ? '#0EA5E9' : 'var(--success)' }}>{log.method}</span>}
                </td>
                <td style={{ ...td, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.url ?? '—'}</td>
                <td style={td}>{log.response_status ?? '—'}</td>
                <td style={{ ...td, fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>{log.duration_ms != null ? `${log.duration_ms}ms` : '—'}</td>
                <td style={td}><span style={{ fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>{log.triggered_by}</span></td>
                <td style={{ ...td, fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{new Date(log.since * 1000).toLocaleString()}</td>
              </tr>
            )
          })}
          {logs.length === 0 && (
            <tr><td colSpan={7} style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>No executions yet</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

function ConfigField({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{label}</span>
      <span style={{ fontSize: mono ? 12 : 13, fontWeight: 500, fontFamily: mono ? 'JetBrains Mono, monospace' : undefined }}>{value}</span>
    </div>
  )
}

function DrawerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  )
}

function KV({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 4, fontSize: 12 }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 120, flexShrink: 0 }}>{k}</span>
      <span style={{ fontFamily: mono ? 'JetBrains Mono, monospace' : undefined, fontSize: mono ? 11 : 12 }}>{v}</span>
    </div>
  )
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 12, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'pre', overflowX: 'auto', lineHeight: 1.6 }}>{children}</pre>
  )
}
