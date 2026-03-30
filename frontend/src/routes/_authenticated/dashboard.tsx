import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { integrationService } from '@/services/integration-service'
import { STATUS } from '@/types/api-types'

export const Route = createFileRoute('/_authenticated/dashboard')({
  component: DashboardPage,
})

const SvgIntegration = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 8h4M10 8h4M6 5l-2 3 2 3M10 5l2 3-2 3"/>
  </svg>
)
const SvgCheck = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M3 8l3 3 7-6"/></svg>
)
const SvgAlert = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6"/><path d="M8 5v3M8 10.5v.5"/></svg>
)
const SvgClock = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="6"/><path d="M8 5v3l2 2"/></svg>
)
const SvgPlay = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3l8 5-8 5V3z" fill="currentColor" stroke="none"/></svg>
)
const SvgWarning = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2L2 13h12L8 2z"/><path d="M8 7v3M8 11.5v.5"/></svg>
)
const SvgPlus = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M8 3v10M3 8h10"/></svg>
)

function DashboardPage() {
  const { data: integrations = [], isLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => integrationService.list(),
  })

  const active = integrations.filter((i) => i.status === STATUS.ACTIVE).length
  const errors = integrations.filter((i) => i.status === STATUS.ERROR).length
  const total = integrations.length
  const successRate = total > 0 ? (((total - errors) / total) * 100).toFixed(1) : '—'

  const card: React.CSSProperties = {
    background: 'var(--bg-surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', padding: '16px 20px',
  }

  const sectionCard: React.CSSProperties = {
    background: 'var(--bg-surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
  }

  return (
    <div style={{ overflowY: 'auto', flex: 1 }}>
      {/* Page toolbar */}
      <div style={{
        padding: '12px 20px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)', display: 'flex', alignItems: 'center',
        justifyContent: 'space-between', flexShrink: 0,
      }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em' }}>Dashboard</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Last updated just now</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn-sm btn-stroked">Last 7 days ▾</button>
          <Link to="/integrations" className="btn btn-primary" style={{ textDecoration: 'none' }}>
            <SvgPlus /> New Integration
          </Link>
        </div>
      </div>
      <div style={{ padding: 20 }}>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--accent-bg)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SvgIntegration />
            </div>
            <span style={{ fontSize: 11, fontWeight: 500, color: isLoading ? 'var(--text-muted)' : 'var(--success)' }}>
              {isLoading ? '…' : `${active} active`}
            </span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>{isLoading ? '—' : total}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Total Integrations</div>
        </div>

        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--success-bg)', color: 'var(--success)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SvgCheck />
            </div>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--success)' }}>↑ 0.3%</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>{isLoading ? '—' : `${successRate}%`}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Success Rate (7d)</div>
        </div>

        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--error-bg)', color: 'var(--error)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SvgAlert />
            </div>
            <span style={{ fontSize: 11, fontWeight: 500, color: errors > 0 ? 'var(--error)' : 'var(--text-muted)' }}>
              {errors > 0 ? `↑ ${errors} errors` : 'All clear'}
            </span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', color: errors > 0 ? 'var(--error)' : undefined }}>
            {isLoading ? '—' : errors}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Failed Executions</div>
        </div>

        <div style={card}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--warning-bg)', color: 'var(--warning)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SvgClock />
            </div>
            <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)' }}>avg</span>
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em' }}>—</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>Avg Response Time</div>
        </div>
      </div>

      {/* Two-column content */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16 }}>
        {/* Active integrations */}
        <div style={sectionCard}>
          <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Active Integrations</span>
            <Link to="/integrations" className="btn-sm btn-stroked" style={{ textDecoration: 'none' }}>View all</Link>
          </div>
          <div style={{ padding: '0 20px' }}>
            {isLoading ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>Loading…</div>
            ) : integrations.length === 0 ? (
              <div style={{ padding: '24px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>No integrations yet</div>
            ) : (
              integrations.slice(0, 6).map((item, idx) => (
                <div key={item.id} style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  padding: '10px 0',
                  borderBottom: idx < Math.min(integrations.length, 6) - 1 ? '1px solid rgba(0,0,0,0.05)' : 'none',
                }}>
                  <div style={{ width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: 'var(--accent)' }}>
                    <SvgIntegration />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Link to="/integrations/$integrationId" params={{ integrationId: item.id }} style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </Link>
                      <span className={`badge ${item.status === STATUS.ACTIVE ? 'badge-active' : item.status === STATUS.ERROR ? 'badge-error' : 'badge-warning'}`}>
                        {item.status}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {item.auth_method} · {item.type}
                    </div>
                  </div>
                  <button className="hbtn" title="View logs">
                    <SvgPlay />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Alerts */}
          <div style={sectionCard}>
            <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Alerts</span>
              {errors > 0 && <span className="badge badge-error">{errors} issue{errors > 1 ? 's' : ''}</span>}
            </div>
            <div style={{ padding: '12px 16px' }}>
              {errors === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '4px 0' }}>No active alerts</div>
              ) : (
                integrations.filter(i => i.status === STATUS.ERROR).slice(0, 3).map(item => (
                  <div key={item.id} style={{
                    display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 10px',
                    background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)',
                    borderRadius: 'var(--radius)', marginBottom: 6, fontSize: 12, color: 'var(--error)',
                  }}>
                    <span style={{ flexShrink: 0, marginTop: 1 }}><SvgAlert /></span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, marginBottom: 2 }}>{item.name}</div>
                      Integration error · Check configuration
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent activity */}
          <div style={sectionCard}>
            <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>Recent Activity</span>
              <Link to="/logs" className="btn-sm btn-stroked" style={{ textDecoration: 'none' }}>View logs</Link>
            </div>
            <div style={{ padding: '0 20px' }}>
              {integrations.slice(0, 5).map((item, idx) => (
                <div key={item.id} style={{
                  display: 'flex', alignItems: 'flex-start', gap: 10,
                  padding: '8px 0',
                  borderBottom: idx < 4 ? '1px solid rgba(0,0,0,0.05)' : 'none',
                }}>
                  <span style={{
                    width: 6, height: 6, borderRadius: '50%', flexShrink: 0, marginTop: 5,
                    background: item.status === STATUS.ACTIVE ? 'var(--success)' : item.status === STATUS.ERROR ? 'var(--error)' : 'var(--accent)',
                  }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12 }}>{item.name}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      {item.status === STATUS.ACTIVE ? 'Active' : item.status}
                    </div>
                  </div>
                </div>
              ))}
              {integrations.length === 0 && !isLoading && (
                <div style={{ padding: '16px 0', fontSize: 12, color: 'var(--text-muted)' }}>No recent activity</div>
              )}
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
