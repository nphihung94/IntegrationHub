import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { registrationService, type IntegrationRegistration } from '@/services/integration-registration-service'
import type { ExecutionLog } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/registrations')({
  component: RegistrationsPage,
})

const STATUS_ACTIVE = 1

function statusBadge(status: number) {
  const active = status === STATUS_ACTIVE
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 10,
      background: active ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
      color: active ? '#16a34a' : '#dc2626',
    }}>
      {active ? 'Active' : 'Revoked'}
    </span>
  )
}

function relativeTime(ts: number | null): string {
  if (!ts) return 'Never'
  const diff = Math.floor(Date.now() / 1000) - ts
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

function LogRow({ log }: { log: ExecutionLog }) {
  const ok = log.status === 1
  return (
    <div style={{
      display: 'grid', gridTemplateColumns: '120px 60px 1fr 90px',
      gap: 12, padding: '8px 16px', borderBottom: '1px solid var(--border)',
      fontSize: 12, alignItems: 'center',
    }}>
      <span style={{ color: 'var(--text-muted)', fontFamily: 'monospace' }}>
        {relativeTime(log.since)}
      </span>
      <span style={{
        padding: '2px 6px', borderRadius: 4, fontSize: 11, fontWeight: 600,
        background: ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
        color: ok ? '#16a34a' : '#dc2626',
      }}>
        {ok ? 'OK' : 'FAIL'}
      </span>
      <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {log.method} {log.url ?? '—'}
      </span>
      <span style={{ color: 'var(--text-muted)', textAlign: 'right' }}>
        {log.duration_ms != null ? `${log.duration_ms}ms` : '—'}
      </span>
    </div>
  )
}

function LogsPanel({ reg, onClose }: { reg: IntegrationRegistration; onClose: () => void }) {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['reg-logs', reg.id],
    queryFn: () => registrationService.getLogs(reg.id),
  })

  return (
    <div style={{
      position: 'fixed', top: 0, right: 0, bottom: 0, width: 560,
      background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)',
      display: 'flex', flexDirection: 'column', zIndex: 50,
      boxShadow: '-4px 0 24px rgba(0,0,0,0.08)',
    }}>
      {/* Header */}
      <div style={{
        height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 16px', borderBottom: '1px solid var(--border)', flexShrink: 0,
      }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{reg.app_name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {reg.integration_name ?? 'Unknown integration'} · Token: {reg.token_prefix}••••••••
          </div>
        </div>
        <button onClick={onClose} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: 'var(--text-muted)', padding: 4, borderRadius: 4,
        }}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M4 4l8 8M12 4l-8 8"/>
          </svg>
        </button>
      </div>

      {/* Log header */}
      <div style={{
        display: 'grid', gridTemplateColumns: '120px 60px 1fr 90px',
        gap: 12, padding: '6px 16px', borderBottom: '1px solid var(--border)',
        fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
        textTransform: 'uppercase', letterSpacing: '0.05em', flexShrink: 0,
      }}>
        <span>Time</span><span>Status</span><span>Request</span><span style={{ textAlign: 'right' }}>Duration</span>
      </div>

      {/* Logs */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {isLoading && (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            Loading logs…
          </div>
        )}
        {!isLoading && logs.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No executions yet for this registration.
          </div>
        )}
        {logs.map(log => <LogRow key={log.id} log={log} />)}
      </div>
    </div>
  )
}

function RevokeModal({ reg, onCancel, onConfirm }: {
  reg: IntegrationRegistration
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 60,
    }}>
      <div style={{
        background: 'var(--bg-surface)', borderRadius: 'var(--radius)',
        border: '1px solid var(--border)', padding: 24, width: 380,
      }}>
        <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>Revoke registration?</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 20 }}>
          <strong>{reg.app_name}</strong> will immediately lose access. This cannot be undone.
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onCancel}>Cancel</button>
          <button className="btn btn-danger" onClick={onConfirm}>Revoke</button>
        </div>
      </div>
    </div>
  )
}

export default function RegistrationsPage() {
  const qc = useQueryClient()
  const [logsFor, setLogsFor] = useState<IntegrationRegistration | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<IntegrationRegistration | null>(null)
  const [filterIntegration, setFilterIntegration] = useState('')

  const { data: registrations = [], isLoading } = useQuery({
    queryKey: ['registrations'],
    queryFn: () => registrationService.listAll(),
  })

  const revokeMut = useMutation({
    mutationFn: (reg: IntegrationRegistration) =>
      registrationService.revoke(reg.integration_id, reg.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['registrations'] })
      setRevokeTarget(null)
    },
  })

  // Unique integration names for filter
  const integrationNames = [...new Set(
    registrations.map(r => r.integration_name).filter(Boolean)
  )] as string[]

  const filtered = filterIntegration
    ? registrations.filter(r => r.integration_name === filterIntegration)
    : registrations

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Header */}
      <div style={{
        height: 52, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', borderBottom: '1px solid var(--border)', flexShrink: 0,
      }}>
        <div>
          <span style={{ fontSize: 15, fontWeight: 700 }}>External Registrations</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>
            {registrations.length} total
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {integrationNames.length > 0 && (
            <select
              value={filterIntegration}
              onChange={e => setFilterIntegration(e.target.value)}
              style={{ height: 30, fontSize: 12, padding: '0 8px', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            >
              <option value="">All integrations</option>
              {integrationNames.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          )}
        </div>
      </div>

      {/* Table */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {/* Column headers */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 160px 120px 100px 80px 90px',
          gap: 12, padding: '8px 24px', borderBottom: '1px solid var(--border)',
          fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
          textTransform: 'uppercase', letterSpacing: '0.05em', position: 'sticky', top: 0,
          background: 'var(--bg-surface)', zIndex: 1,
        }}>
          <span>App</span>
          <span>Integration</span>
          <span>Token</span>
          <span>Status</span>
          <span>Last Used</span>
          <span></span>
        </div>

        {isLoading && (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            Loading…
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            No external registrations yet. Create one from an integration's Registered tab.
          </div>
        )}

        {filtered.map(reg => (
          <div
            key={reg.id}
            style={{
              display: 'grid', gridTemplateColumns: '1fr 160px 120px 100px 80px 90px',
              gap: 12, padding: '12px 24px', borderBottom: '1px solid var(--border)',
              alignItems: 'center', cursor: 'pointer',
              background: logsFor?.id === reg.id ? 'var(--accent-bg)' : 'transparent',
            }}
            onClick={() => setLogsFor(logsFor?.id === reg.id ? null : reg)}
          >
            {/* App name + url */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                {reg.app_name}
              </div>
              {reg.app_url && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {reg.app_url}
                </div>
              )}
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {reg.integration_name ?? '—'}
            </span>
            <span style={{ fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>
              {reg.token_prefix}••••••••
            </span>
            {statusBadge(reg.status)}
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {relativeTime(reg.last_used)}
            </span>
            {/* Actions */}
            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
              <button
                onClick={() => setLogsFor(logsFor?.id === reg.id ? null : reg)}
                title="View logs"
                style={{
                  background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                  cursor: 'pointer', padding: '3px 6px', color: 'var(--text-secondary)',
                }}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 4h12M2 7h9M2 10h11M2 13h7"/></svg>
              </button>
              {reg.status === STATUS_ACTIVE && (
                <button
                  onClick={() => setRevokeTarget(reg)}
                  title="Revoke"
                  style={{
                    background: 'none', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                    cursor: 'pointer', padding: '3px 6px', color: 'var(--error)',
                  }}
                >
                  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {logsFor && <LogsPanel reg={logsFor} onClose={() => setLogsFor(null)} />}
      {revokeTarget && (
        <RevokeModal
          reg={revokeTarget}
          onCancel={() => setRevokeTarget(null)}
          onConfirm={() => revokeMut.mutate(revokeTarget)}
        />
      )}
    </div>
  )
}
