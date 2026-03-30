import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { logService } from '@/services/log-service'
import { useSSELogStream } from '@/hooks/use-sse-log-stream'
import { StatusBadge } from '@/components/ui/status-badge'
import type { ExecutionLog, AuditLog } from '@/types/api-types'
import { STATUS } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/logs')({
  component: LogsPage,
})

const SvgClose = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <path d="M4 4l8 8M12 4l-8 8"/>
  </svg>
)

function LogsPage() {
  const [tab, setTab] = useState<'executions' | 'audit'>('executions')
  const [execCursor, setExecCursor] = useState<string | undefined>()
  const [auditCursor, setAuditCursor] = useState<string | undefined>()
  const [execItems, setExecItems] = useState<ExecutionLog[]>([])
  const [auditItems, setAuditItems] = useState<AuditLog[]>([])
  const [selectedLog, setSelectedLog] = useState<ExecutionLog | null>(null)
  const { logs: streamLogs, connected } = useSSELogStream(tab === 'executions')

  const execQuery = useQuery({
    queryKey: ['logs', 'executions', execCursor],
    queryFn: () => logService.queryExecutionLogs({ cursor: execCursor, limit: 50 }),
  })

  const auditQuery = useQuery({
    queryKey: ['logs', 'audit', auditCursor],
    queryFn: () => logService.queryAuditLogs({ cursor: auditCursor, limit: 50 }),
    enabled: tab === 'audit',
  })

  useEffect(() => {
    if (execQuery.data?.items) {
      setExecItems((prev) => execCursor ? [...prev, ...execQuery.data!.items] : execQuery.data!.items)
    }
  }, [execQuery.data]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (auditQuery.data?.items) {
      setAuditItems((prev) => auditCursor ? [...prev, ...auditQuery.data!.items] : auditQuery.data!.items)
    }
  }, [auditQuery.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const displayedExecLogs = tab === 'executions'
    ? [...streamLogs.filter((l) => !execItems.find((e) => e.id === l.id)), ...execItems]
    : execItems

  const successCount = displayedExecLogs.filter((l) => l.status === STATUS.DONE || l.status === STATUS.ACTIVE).length
  const failedCount = displayedExecLogs.filter((l) => l.status === STATUS.FAILED || l.status === STATUS.ERROR).length
  const total = displayedExecLogs.length
  const successRate = total > 0 ? ((successCount / total) * 100).toFixed(1) : '—'
  const avgDur = total > 0
    ? Math.round(displayedExecLogs.filter((l) => l.duration_ms != null).reduce((s, l) => s + l.duration_ms!, 0) / total)
    : null

  const methodColor = (m?: string) => {
    if (!m) return ''
    const u = m.toUpperCase()
    if (u === 'GET') return 'badge-method-get'
    if (u === 'POST') return 'badge-method-post'
    if (u === 'PUT') return 'badge-method-put'
    return 'badge-method-get'
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        padding: '12px 20px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 700 }}>Logs</span>
          {connected && tab === 'executions' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: 'var(--error)' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--error)', display: 'inline-block', animation: 'pulse 1.5s infinite' }} />
              LIVE
            </div>
          )}
        </div>
        <button className="btn-sm btn-stroked">Export</button>
      </div>

      {/* Tab bar */}
      <div style={{
        display: 'flex', alignItems: 'center', padding: '0 20px',
        background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', flexShrink: 0,
      }}>
        {(['executions', 'audit'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: '10px 16px', fontSize: 13, fontWeight: tab === t ? 600 : 500,
            color: tab === t ? 'var(--accent)' : 'var(--text-muted)',
            borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`,
            background: 'none', cursor: 'pointer',
          }}>
            {t === 'executions' ? 'Execution Logs' : 'Audit Trail'}
          </button>
        ))}
      </div>

      {tab === 'executions' && (
        <>
          {/* Filter bar */}
          <div style={{
            padding: '8px 20px', borderBottom: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
          }}>
            {[
              { options: ['All Integrations'] },
              { options: ['All Status', 'Success', 'Failed', 'Timeout'] },
              { options: ['Last 24h', 'Last 7d', 'Last 30d'] },
            ].map(({ options }) => (
              <select key={options[0]} style={{
                height: 28, padding: '0 8px', width: 'auto',
                background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-secondary)',
                flexShrink: 0,
              }}>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            ))}
            <input type="text" placeholder="Search URL, error message…" style={{
              height: 28, padding: '0 10px', background: 'var(--bg-elevated)',
              border: '1px solid var(--border)', borderRadius: 'var(--radius)',
              fontSize: 12, width: 180, outline: 'none', color: 'var(--text-primary)',
              flexShrink: 0,
            }} />
          </div>

          {/* Stats strip */}
          <div style={{
            padding: '10px 20px', borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', gap: 32,
            background: 'var(--bg-surface)', flexShrink: 0,
          }}>
            {[
              { lbl: 'TOTAL', val: total, color: 'var(--text-primary)' },
              { lbl: 'SUCCESS RATE', val: `${successRate}%`, color: 'var(--success)' },
              { lbl: 'FAILED', val: failedCount, color: failedCount > 0 ? 'var(--error)' : 'var(--text-secondary)' },
              { lbl: 'AVG DURATION', val: avgDur != null ? `${avgDur}ms` : '—', color: 'var(--text-secondary)' },
            ].map(({ lbl, val, color }) => (
              <div key={lbl} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{lbl}</span>
                <span style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em', color }}>{val}</span>
              </div>
            ))}
          </div>

          {/* Table */}
          <div style={{ flex: 1, overflowY: 'auto', marginRight: selectedLog ? 460 : 0 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  {['Status', 'Integration', 'Method', 'URL', 'Code', 'Duration', 'Triggered by', 'Time'].map((h) => (
                    <th key={h} style={{
                      padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600,
                      color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em',
                      borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap',
                      position: 'sticky', top: 0, background: 'var(--bg-surface)',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {displayedExecLogs.map((log) => (
                  <tr key={log.id}
                    onClick={() => setSelectedLog(log === selectedLog ? null : log)}
                    style={{ cursor: 'pointer', background: log === selectedLog ? 'var(--accent-bg)' : undefined }}>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                      <StatusBadge status={log.status} />
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 12 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: 'var(--accent-bg)', flexShrink: 0 }} />
                        {((log.integration_export as Record<string, unknown>)?.name as string) ?? log.integration_id ?? '—'}
                      </div>
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                      {log.method && <span className={`badge ${methodColor(log.method)}`}>{log.method}</span>}
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {log.url ?? '—'}
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>
                      {log.response_status ? (
                        <span style={{ color: log.response_status >= 400 ? 'var(--error)' : log.response_status >= 300 ? 'var(--warning)' : 'var(--success)' }}>
                          {log.response_status}
                        </span>
                      ) : '—'}
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--text-secondary)' }}>
                      {log.duration_ms != null ? `${log.duration_ms}ms` : '—'}
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 11 }}>
                      <span style={{ fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 13, background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                        {log.triggered_by ?? 'system'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(log.since * 1000).toLocaleString()}
                    </td>
                  </tr>
                ))}
                {displayedExecLogs.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No execution logs yet
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {execQuery.data?.next_cursor && (
              <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center' }}>
                <button className="btn btn-stroked" onClick={() => setExecCursor(execQuery.data!.next_cursor!)}>
                  Load More
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'audit' && (
        <div style={{ flex: 1, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Action', 'Resource', 'Actor', 'Time'].map((h) => (
                  <th key={h} style={{
                    padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600,
                    color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em',
                    borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg-surface)',
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {auditItems.map((log) => (
                <tr key={log.id}>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 13 }}>{log.action}</td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', color: 'var(--text-muted)', fontSize: 12 }}>{log.resource_type}</td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', color: 'var(--text-muted)', fontSize: 12 }}>
                    {String((log.actor_export as Record<string, unknown>).type ?? '—')}
                  </td>
                  <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', color: 'var(--text-muted)', fontSize: 12 }}>
                    {new Date(log.since * 1000).toLocaleString()}
                  </td>
                </tr>
              ))}
              {auditItems.length === 0 && (
                <tr><td colSpan={4} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)' }}>No audit logs yet</td></tr>
              )}
            </tbody>
          </table>
          {auditQuery.data?.next_cursor && (
            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center' }}>
              <button className="btn btn-stroked" onClick={() => setAuditCursor(auditQuery.data!.next_cursor!)}>Load More</button>
            </div>
          )}
        </div>
      )}

      {/* Log detail drawer */}
      {selectedLog && (
        <div style={{
          position: 'fixed', top: 42, right: 0, bottom: 0, width: 460,
          background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)',
          display: 'flex', flexDirection: 'column', zIndex: 50,
        }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              <StatusBadge status={selectedLog.status} />
              Log Detail
            </div>
            <button className="hbtn" onClick={() => setSelectedLog(null)}><SvgClose /></button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
            <DrawerSection title="Summary">
              <KvRow label="Status"><StatusBadge status={selectedLog.status} /></KvRow>
              <KvRow label="Method">{selectedLog.method ?? '—'}</KvRow>
              <KvRow label="Response Code">{String(selectedLog.response_status ?? '—')}</KvRow>
              <KvRow label="Duration">{selectedLog.duration_ms != null ? `${selectedLog.duration_ms}ms` : '—'}</KvRow>
              <KvRow label="Triggered By">{selectedLog.triggered_by}</KvRow>
              <KvRow label="Time">{new Date(selectedLog.since * 1000).toLocaleString()}</KvRow>
            </DrawerSection>
            <DrawerSection title="Request">
              <KvRow label="URL">{selectedLog.url ?? '—'}</KvRow>
            </DrawerSection>
            <DrawerSection title="Response">
              <pre style={{
                background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                padding: 12, fontFamily: "'JetBrains Mono', monospace", fontSize: 11,
                color: 'var(--text-secondary)', overflow: 'auto', maxHeight: 200, lineHeight: 1.6,
              }}>
                {JSON.stringify(selectedLog.response_body, null, 2)}
              </pre>
            </DrawerSection>
            {selectedLog.error_message && (
              <DrawerSection title="Error">
                <div style={{
                  background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)',
                  borderRadius: 'var(--radius)', padding: 12, fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11, color: 'var(--error)', lineHeight: 1.6,
                }}>
                  {selectedLog.error_message}
                </div>
              </DrawerSection>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function DrawerSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
        {title}
      </div>
      {children}
    </div>
  )
}

function KvRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 4, fontSize: 12 }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 140, flexShrink: 0, fontSize: 11 }}>{label}</span>
      <span style={{ color: 'var(--text-primary)', fontFamily: "'JetBrains Mono', monospace", fontSize: 11, wordBreak: 'break-all' }}>
        {children}
      </span>
    </div>
  )
}
