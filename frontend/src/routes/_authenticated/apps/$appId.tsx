import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { APP_CATALOG } from '@/data/app-catalog'
import { integrationService } from '@/services/integration-service'
import { logService } from '@/services/log-service'
import { STATUS } from '@/types/api-types'
import { ConnectAppModal } from '@/components/integrations/connect-app-modal'

export const Route = createFileRoute('/_authenticated/apps/$appId')({
  component: AppDetailPage,
})

const TABS = ['capabilities', 'integrations', 'logs'] as const
type Tab = typeof TABS[number]

const AUTH_BADGE: Record<string, string> = {
  oauth2: 'badge-active', api_key: 'badge-type', webhook: 'badge-warning',
}

const SvgCheck = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 12, height: 12, flexShrink: 0 }}>
    <path d="M3 8l3 3 7-6"/>
  </svg>
)

function statusDotColor(s: number) {
  if (s === STATUS.DONE || s === STATUS.ACTIVE) return 'var(--success)'
  if (s === STATUS.FAILED || s === STATUS.ERROR) return 'var(--error)'
  if (s === STATUS.PAUSED) return 'var(--warning)'
  return 'var(--text-muted)'
}
function statusLabel(s: number) {
  if (s === STATUS.ACTIVE) return 'active'
  if (s === STATUS.PAUSED) return 'paused'
  if (s === STATUS.ERROR) return 'error'
  if (s === STATUS.DONE) return 'done'
  if (s === STATUS.FAILED) return 'failed'
  return 'inactive'
}

function AppDetailPage() {
  const { appId } = Route.useParams()
  const [tab, setTab] = useState<Tab>('capabilities')
  const [showConnect, setShowConnect] = useState(false)

  const app = APP_CATALOG.find(a => a.id === appId)

  const { data: allIntegrations = [] } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => integrationService.list(),
  })

  // Match integrations whose base_url starts with this app's baseUrl
  const appIntegrations = allIntegrations.filter(i => {
    const base = (i.config as Record<string, unknown>).base_url as string | undefined
    return base && (base.startsWith(app?.baseUrl ?? '__none__') || app?.baseUrl.startsWith(base.split('/').slice(0, 3).join('/')))
  })

  const connectedIds = appIntegrations.map(i => i.id)

  const { data: logsData } = useQuery({
    queryKey: ['logs', 'app', appId],
    queryFn: async () => {
      if (connectedIds.length === 0) return { items: [] }
      // Fetch logs for the first matched integration (simplest approach)
      return logService.queryExecutionLogs({ integration_id: connectedIds[0], limit: 30 })
    },
    enabled: tab === 'logs' && connectedIds.length > 0,
  })

  if (!app) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 14, fontWeight: 600 }}>App not found</div>
        <Link to="/apps" className="btn-sm btn-stroked" style={{ textDecoration: 'none' }}>← Back to App Library</Link>
      </div>
    )
  }

  const logs = logsData?.items ?? []

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Cover */}
      <div style={{ padding: '16px 20px 0', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0 }}>
        {/* Breadcrumb */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginBottom: 14 }}>
          <Link to="/apps" style={{ color: 'var(--text-muted)' }}>App Library</Link>
          <span style={{ opacity: 0.4 }}>/</span>
          <span style={{ color: 'var(--text-secondary)' }}>{app.name}</span>
        </div>

        {/* Header row */}
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 14 }}>
          {/* Avatar */}
          <div style={{
            width: 52, height: 52, borderRadius: 12, flexShrink: 0, background: app.color,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: app.initials.length > 1 ? 14 : 22, fontWeight: 700,
          }}>{app.initials}</div>

          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em' }}>{app.name}</span>
              <span className={`badge ${AUTH_BADGE[app.authType]}`} style={{ fontSize: 10 }}>{app.authType}</span>
              <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-muted)', fontWeight: 500 }}>{app.category}</span>
              {appIntegrations.length > 0 && (
                <span className="badge badge-active" style={{ fontSize: 10 }}>
                  {appIntegrations.length} connected
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>{app.tagline}</div>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0, maxWidth: 600 }}>{app.description}</p>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {appIntegrations.length > 0 && (
              <Link to="/integrations" className="btn-sm btn-stroked" style={{ textDecoration: 'none' }}>Manage →</Link>
            )}
            <button
              className="btn btn-primary"
              style={{ height: 32, fontSize: 13 }}
              onClick={() => setShowConnect(true)}
            >
              + Connect
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex' }}>
          {TABS.map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              padding: '10px 16px', fontSize: 13, fontWeight: tab === t ? 600 : 500,
              color: tab === t ? 'var(--accent)' : 'var(--text-muted)',
              borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'none', cursor: 'pointer', textTransform: 'capitalize',
            }}>
              {t}{t === 'integrations' && appIntegrations.length > 0 ? ` (${appIntegrations.length})` : ''}
              {t === 'logs' && logs.length > 0 ? ` (${logs.length})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>

        {/* ── Capabilities ── */}
        {tab === 'capabilities' && (
          <div style={{ maxWidth: 720 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
              Everything you can do through IntegrationHub with <strong>{app.name}</strong>.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {app.capabilities.map((cap, i) => (
                <div key={i} style={{
                  background: 'var(--bg-surface)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)', padding: '14px 18px',
                  display: 'flex', alignItems: 'flex-start', gap: 12,
                }}>
                  <span style={{ marginTop: 2, color: 'var(--success)', flexShrink: 0 }}><SvgCheck /></span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{cap.action}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>{cap.description}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Auth + fields info */}
            <div style={{ marginTop: 24, background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
              <div style={{ padding: '12px 18px', borderBottom: '1px solid var(--border)' }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Connection Requirements</span>
              </div>
              <div style={{ padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                  <span style={{ color: 'var(--text-muted)', minWidth: 120 }}>Auth method</span>
                  <span className={`badge ${AUTH_BADGE[app.authType]}`} style={{ fontSize: 10 }}>{app.authType}</span>
                </div>
                <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                  <span style={{ color: 'var(--text-muted)', minWidth: 120 }}>Base URL</span>
                  <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>{app.baseUrl}</span>
                </div>
                {app.scopes && app.scopes.length > 0 && (
                  <div style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 120 }}>Scopes</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {app.scopes.map(s => (
                        <span key={s} style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: 'var(--bg-elevated)', fontFamily: 'JetBrains Mono, monospace' }}>{s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {app.fields.map(f => (
                  <div key={f.key} style={{ display: 'flex', gap: 12, fontSize: 12 }}>
                    <span style={{ color: 'var(--text-muted)', minWidth: 120 }}>{f.label}</span>
                    <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-muted)' }}>{f.placeholder}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Integrations ── */}
        {tab === 'integrations' && (
          appIntegrations.length === 0 ? (
            <div style={{ padding: '48px 0', textAlign: 'center' }}>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>No integrations connected for {app.name} yet.</div>
              <button className="btn btn-primary" style={{ height: 32, fontSize: 13 }} onClick={() => setShowConnect(true)}>
                + Connect {app.name}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 720 }}>
              {appIntegrations.map(item => {
                const cfg = item.config as Record<string, unknown>
                const credName = (item.credential_export as Record<string, unknown>)?.name as string | undefined
                return (
                  <div key={item.id} style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: statusDotColor(item.status), flexShrink: 0, boxShadow: item.status === STATUS.ACTIVE ? '0 0 0 2px rgba(34,197,94,0.2)' : undefined }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', gap: 8 }}>
                        <span>{statusLabel(item.status)}</span>
                        {cfg.base_url != null && <><span>·</span><span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10 }}>{String(cfg.base_url)}</span></>}
                        {credName && <><span>·</span><span>{credName}</span></>}
                      </div>
                    </div>
                    <Link
                      to="/integrations/$integrationId"
                      params={{ integrationId: item.id }}
                      className="btn-sm btn-stroked"
                      style={{ textDecoration: 'none', flexShrink: 0 }}
                    >
                      View →
                    </Link>
                  </div>
                )
              })}
            </div>
          )
        )}

        {/* ── Logs ── */}
        {tab === 'logs' && (
          connectedIds.length === 0 ? (
            <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No connected integrations — no logs available.
            </div>
          ) : logs.length === 0 ? (
            <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No execution logs yet.</div>
          ) : (
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-elevated)' }}>
                    {['Status', 'Integration', 'Method', 'URL', 'Code', 'Duration', 'Time'].map(h => (
                      <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                      <td style={{ padding: '9px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: statusDotColor(log.status), flexShrink: 0 }} />
                          <span style={{ fontSize: 11 }}>{statusLabel(log.status)}</span>
                        </div>
                      </td>
                      <td style={{ padding: '9px 14px', fontSize: 11, color: 'var(--text-muted)' }}>
                        {String((log.integration_export as Record<string, unknown>)?.name ?? '—')}
                      </td>
                      <td style={{ padding: '9px 14px' }}>
                        {log.method && <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 5px', borderRadius: 8, fontFamily: 'JetBrains Mono, monospace', background: log.method === 'GET' ? 'rgba(56,189,248,0.1)' : 'rgba(34,197,94,0.1)', color: log.method === 'GET' ? '#0EA5E9' : 'var(--success)' }}>{log.method}</span>}
                      </td>
                      <td style={{ padding: '9px 14px', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.url ?? '—'}</td>
                      <td style={{ padding: '9px 14px', fontSize: 12 }}>{log.response_status ?? '—'}</td>
                      <td style={{ padding: '9px 14px', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-muted)' }}>{log.duration_ms != null ? `${log.duration_ms}ms` : '—'}</td>
                      <td style={{ padding: '9px 14px', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{new Date(log.since * 1000).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {showConnect && (
        <ConnectAppModal
          app={app}
          onClose={() => setShowConnect(false)}
        />
      )}
    </div>
  )
}
