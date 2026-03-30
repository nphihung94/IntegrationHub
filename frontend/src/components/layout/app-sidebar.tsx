import { Link, useNavigate, useRouterState } from '@tanstack/react-router'

const NAV_SECTIONS = [
  {
    label: 'Overview',
    items: [
      {
        to: '/dashboard', label: 'Dashboard',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/></svg>,
      },
      {
        to: '/settings', label: 'Settings',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="2"/><path d="M8 2v1M8 13v1M2 8h1M13 8h1M3.5 3.5l.7.7M11.8 11.8l.7.7M3.5 12.5l.7-.7M11.8 4.2l.7-.7"/></svg>,
      },
    ],
  },
  {
    label: 'Integrations',
    items: [
      {
        to: '/integrations', label: 'Integrations',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 8h4M10 8h4M6 5l-2 3 2 3M10 5l2 3-2 3"/></svg>,
      },
      {
        to: '/apps', label: 'App Library',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/><rect x="2" y="9" width="5" height="5" rx="1"/><path d="M9 11.5h5M11.5 9v5"/></svg>,
      },
      {
        to: '/credentials', label: 'Credentials',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="6" width="10" height="7" rx="1"/><path d="M5 6V5a3 3 0 0 1 6 0v1"/></svg>,
      },
      {
        to: '/registrations', label: 'Registrations',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="12" height="10" rx="1"/><path d="M5 7h6M5 10h4"/><circle cx="12" cy="5" r="2.5" fill="var(--bg-surface)" stroke="currentColor"/><path d="M12 4v1l.5.5"/></svg>,
      },
      {
        to: '/webhooks', label: 'Webhooks',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2v3M8 11v3M2 8h3M11 8h3"/><circle cx="8" cy="8" r="2"/></svg>,
      },
    ],
  },
  {
    label: 'Observability',
    items: [
      {
        to: '/logs', label: 'Exec Logs',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 4h12M2 7h9M2 10h11M2 13h7"/></svg>,
      },
      {
        to: '/audit', label: 'Audit Trail',
        icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4h12M2 8h8M2 12h5"/><circle cx="12" cy="12" r="3"/><path d="M12 11v1l1 1"/></svg>,
      },
    ],
  },
]

const menuItemStyle = (active: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: 8,
  padding: '8px 20px', color: active ? 'var(--accent)' : 'var(--text-secondary)',
  fontSize: 13, cursor: 'pointer', textDecoration: 'none',
  borderLeft: `2px solid ${active ? 'var(--accent)' : 'transparent'}`,
  background: active ? 'var(--accent-bg)' : 'transparent',
  fontWeight: active ? 600 : 400,
  transition: 'background 0.1s, color 0.1s',
  whiteSpace: 'nowrap',
})

export function AppSidebar() {
  const { location } = useRouterState()
  const navigate = useNavigate()

  return (
    <aside style={{
      width: 'var(--sidebar-w)', background: 'var(--bg-surface)',
      borderRight: '1px solid var(--border)', display: 'flex',
      flexDirection: 'column', flexShrink: 0,
    }}>
      <nav style={{ flex: 1, padding: '12px 0', overflowY: 'auto' }}>
        {NAV_SECTIONS.map((section, si) => (
          <div key={section.label}>
            {si > 0 && (
              <div style={{ height: 1, background: 'rgba(0,0,0,0.06)', margin: '8px 20px' }} />
            )}
            <div style={{
              fontSize: 10, fontWeight: 600, color: 'var(--text-muted)',
              textTransform: 'uppercase', letterSpacing: '0.06em',
              padding: '8px 20px 4px',
            }}>
              {section.label}
            </div>
            {section.items.map(({ to, label, icon }) => {
              const active = location.pathname === to || location.pathname.startsWith(to + '/')
              return (
                <Link
                  key={to}
                  to={to as '/dashboard'}
                  style={menuItemStyle(active)}
                >
                  <span style={{ width: 15, height: 15, display: 'flex', alignItems: 'center', flexShrink: 0, color: active ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {icon}
                  </span>
                  {label}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div style={{
        height: 40, flexShrink: 0, borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-around', padding: '0 8px',
      }}>
        {[
          { label: 'Chat', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h12a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H5l-3 2V4a1 1 0 0 1 1-1z"/></svg>, route: undefined },
          { label: "What's New", icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zM8 5v3l2 2"/></svg>, route: undefined },
          { label: 'API Docs', icon: <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 2h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM5 6h6M5 9h4"/></svg>, route: '/api-docs' },
        ].map(({ label, icon, route }) => (
          <button key={label} onClick={() => route && navigate({ to: route as '/api-docs' })} style={{
            flex: 1, height: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
            background: 'transparent', border: 'none', borderRadius: 'var(--radius)',
            color: location.pathname === (route ?? '') ? 'var(--accent)' : 'var(--text-muted)',
            fontSize: 10, cursor: 'pointer', whiteSpace: 'nowrap', padding: '0 4px',
          }}>
            <span style={{ width: 14, height: 14, display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
            {label}
          </button>
        ))}
      </div>
    </aside>
  )
}
