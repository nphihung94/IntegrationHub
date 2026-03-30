import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { APP_CATALOG, APP_CATEGORIES } from '@/data/app-catalog'

export const Route = createFileRoute('/_authenticated/apps/')({
  component: AppsPage,
})

const AUTH_BADGE: Record<string, string> = {
  oauth2: 'badge-active',
  api_key: 'badge-type',
  webhook: 'badge-warning',
}

function AppsPage() {
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')

  const filtered = APP_CATALOG.filter(app => {
    const matchCat = category === 'all' || app.category === category
    const matchSearch = !search || app.name.toLowerCase().includes(search.toLowerCase()) || app.tagline.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em' }}>App Library</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
          Browse and connect applications to your integrations.
        </div>
      </div>

      {/* Filter bar */}
      <div style={{ padding: '10px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <div style={{ height: 28, display: 'flex', alignItems: 'center', gap: 6, background: 'var(--bg-elevated)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '0 10px', minWidth: 200 }}>
          <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ flexShrink: 0, color: 'var(--text-muted)' }}>
            <circle cx="7" cy="7" r="4"/><path d="M11 11l3 3"/>
          </svg>
          <input type="text" placeholder="Search apps…" value={search} onChange={e => setSearch(e.target.value)}
            style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 12 }} />
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {['all', ...APP_CATEGORIES].map(cat => (
            <button key={cat} onClick={() => setCategory(cat)} style={{
              height: 28, padding: '0 12px', borderRadius: 'var(--radius)', border: '1px solid var(--border)',
              fontSize: 12, cursor: 'pointer', fontWeight: category === cat ? 600 : 400,
              background: category === cat ? 'var(--accent-bg)' : 'var(--bg-elevated)',
              color: category === cat ? 'var(--accent)' : 'var(--text-secondary)',
            }}>
              {cat === 'all' ? 'All' : cat}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 'auto' }}>{filtered.length} app{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
        {filtered.length === 0 ? (
          <div style={{ padding: '40px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No apps match your search.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {filtered.map(app => (
              <Link
                key={app.id}
                to="/apps/$appId"
                params={{ appId: app.id }}
                style={{ textDecoration: 'none', color: 'inherit', display: 'flex' }}
              >
                <div style={{
                  background: 'var(--bg-surface)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)', padding: '16px 18px',
                  display: 'flex', flexDirection: 'column', gap: 10,
                  cursor: 'pointer', transition: 'border-color 0.12s', height: '100%',
                }}
                  onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
                  onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {/* Avatar */}
                    <div style={{
                      width: 40, height: 40, borderRadius: 8, flexShrink: 0, background: app.color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: '#fff', fontSize: app.initials.length > 1 ? 12 : 16, fontWeight: 700,
                    }}>{app.initials}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{app.name}</span>
                        <span className={`badge ${AUTH_BADGE[app.authType]}`} style={{ fontSize: 10, flexShrink: 0 }}>{app.authType}</span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.tagline}</div>
                    </div>
                    <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-muted)', fontWeight: 500, flexShrink: 0 }}>{app.category}</span>
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0, flex: 1, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical' }}>
                    {app.description}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                    <span>{app.capabilities.length} capabilities</span>
                    <span style={{ color: 'var(--accent)', fontWeight: 500 }}>View details →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
