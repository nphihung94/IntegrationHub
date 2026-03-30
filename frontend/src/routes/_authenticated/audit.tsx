import { createFileRoute } from '@tanstack/react-router'
import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { logService } from '@/services/log-service'
import type { AuditLog } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/audit')({
  component: AuditPage,
})

const ACTION_COLOR: Record<string, string> = {
  create: 'var(--success)', update: 'var(--accent)', delete: 'var(--error)',
  disable: 'var(--warning)', rotate: '#F59E0B',
}

function actionBadgeStyle(action: string) {
  const verb = action.split('.')[0]?.toLowerCase() ?? ''
  const color = ACTION_COLOR[verb] ?? 'var(--text-muted)'
  return { fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 10, background: `${color}18`, color, fontFamily: 'JetBrains Mono, monospace' }
}

function DiffDrawer({ log, onClose }: { log: AuditLog; onClose: () => void }) {
  const actor = (log.actor_export as Record<string, unknown>)
  return (
    <div style={{ position: 'fixed', top: 42, right: 0, bottom: 0, width: 440, background: 'var(--bg-surface)', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', zIndex: 50 }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Audit Detail</span>
        <button className="hbtn" onClick={onClose}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>
        </button>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Section title="Event">
          <KvRow label="Action"><span style={actionBadgeStyle(log.action)}>{log.action}</span></KvRow>
          <KvRow label="Resource Type">{log.resource_type}</KvRow>
          <KvRow label="Resource ID">{log.resource_id ?? '—'}</KvRow>
          <KvRow label="Time">{new Date(log.since * 1000).toLocaleString()}</KvRow>
        </Section>
        <Section title="Actor">
          <KvRow label="ID">{String(actor?.id ?? log.actor_id ?? '—')}</KvRow>
          <KvRow label="Type">{String(actor?.type ?? '—')}</KvRow>
          <KvRow label="Email">{String(actor?.email ?? '—')}</KvRow>
        </Section>
        {log.diff != null && (
          <Section title="Changes">
            <pre style={{ background: 'var(--bg-base)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 12, fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-secondary)', overflow: 'auto', maxHeight: 300, lineHeight: 1.6, margin: 0 }}>
              {JSON.stringify(log.diff, null, 2)}
            </pre>
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  )
}

function KvRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 5, fontSize: 12 }}>
      <span style={{ color: 'var(--text-muted)', minWidth: 120, flexShrink: 0, fontSize: 11 }}>{label}</span>
      <span style={{ color: 'var(--text-primary)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, wordBreak: 'break-all' }}>{children}</span>
    </div>
  )
}

function AuditPage() {
  const [cursor, setCursor] = useState<string | undefined>()
  const [items, setItems] = useState<AuditLog[]>([])
  const [selected, setSelected] = useState<AuditLog | null>(null)
  const [resourceFilter, setResourceFilter] = useState('')

  const query = useQuery({
    queryKey: ['audit', cursor, resourceFilter],
    queryFn: () => logService.queryAuditLogs({ cursor, limit: 50, resource_type: resourceFilter || undefined }),
  })

  useEffect(() => {
    if (query.data?.items) {
      setItems(prev => cursor ? [...prev, ...query.data!.items] : query.data!.items)
    }
  }, [query.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const resourceTypes = [...new Set(items.map(i => i.resource_type))].filter(Boolean)

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700 }}>Audit Trail</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Track all actions performed in your workspace.</div>
        </div>
        <button className="btn-sm btn-stroked">Export</button>
      </div>

      <div style={{ padding: '8px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <select style={{ height: 28, padding: '0 8px', background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-secondary)', outline: 'none' }}
          value={resourceFilter} onChange={e => { setResourceFilter(e.target.value); setCursor(undefined); setItems([]) }}>
          <option value="">All Resources</option>
          {resourceTypes.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>{items.length} events</span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', marginRight: selected ? 440 : 0 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Action', 'Resource', 'Resource ID', 'Actor', 'Time'].map(h => (
                <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg-surface)', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map(log => (
              <tr key={log.id} onClick={() => setSelected(log === selected ? null : log)} style={{ cursor: 'pointer', background: log === selected ? 'var(--accent-bg)' : undefined }}>
                <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)' }}>
                  <span style={actionBadgeStyle(log.action)}>{log.action}</span>
                </td>
                <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 12 }}>{log.resource_type}</td>
                <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-muted)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.resource_id ?? '—'}</td>
                <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 12, color: 'var(--text-muted)' }}>
                  {String((log.actor_export as Record<string, unknown>)?.email ?? (log.actor_export as Record<string, unknown>)?.type ?? '—')}
                </td>
                <td style={{ padding: '10px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {new Date(log.since * 1000).toLocaleString()}
                </td>
              </tr>
            ))}
            {items.length === 0 && !query.isLoading && (
              <tr><td colSpan={5} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No audit events yet.</td></tr>
            )}
            {query.isLoading && (
              <tr><td colSpan={5} style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Loading…</td></tr>
            )}
          </tbody>
        </table>
        {query.data?.next_cursor && (
          <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center' }}>
            <button className="btn btn-stroked" onClick={() => setCursor(query.data!.next_cursor!)}>Load More</button>
          </div>
        )}
      </div>

      {selected && <DiffDrawer log={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
