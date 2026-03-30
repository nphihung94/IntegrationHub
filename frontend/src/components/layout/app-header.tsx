import { useState, useRef, useEffect } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useAuthStore } from '@/stores/auth-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { authService } from '@/services/auth-service'

const LogoMark = () => (
  <div style={{
    width: 24, height: 24, borderRadius: 5, flexShrink: 0,
    background: 'linear-gradient(135deg, var(--accent), #A99BFF)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  }}>
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2l3 5H5l3-5zM5 9h6v5H5z"/>
    </svg>
  </div>
)

export function AppHeader() {
  const { user, logout } = useAuthStore()
  const { workspaces, currentWorkspaceId, setCurrentWorkspace } = useWorkspaceStore()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  const initials = (user?.full_name?.[0] ?? user?.email?.[0] ?? 'U').toUpperCase()

  return (
    <header style={{
      height: 'var(--header-h)', minHeight: 'var(--header-h)',
      display: 'flex', alignItems: 'center', padding: '0 8px', gap: 4,
      background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)',
      position: 'sticky', top: 0, zIndex: 100, flexShrink: 0,
    }}>
      {/* Left zone */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
        <button className="hbtn" title="Menu">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 4h12M2 8h12M2 12h8"/>
          </svg>
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 4px' }}>
          <LogoMark />
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '-0.02em' }}>IntegrationHub</span>
        </div>
        <div style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px', flexShrink: 0 }} />
        <nav style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button className="hbtn" title="Dashboard" onClick={() => navigate({ to: '/dashboard' })}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="2" width="5" height="5" rx="1"/><rect x="9" y="2" width="5" height="5" rx="1"/>
              <rect x="2" y="9" width="5" height="5" rx="1"/><rect x="9" y="9" width="5" height="5" rx="1"/>
            </svg>
          </button>
          <button className="hbtn" title="Integrations" onClick={() => navigate({ to: '/integrations' })}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 8h4M10 8h4M6 5l-2 3 2 3M10 5l2 3-2 3"/>
            </svg>
          </button>
          <button className="hbtn" title="Logs" onClick={() => navigate({ to: '/logs' })}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="M2 4h12M2 7h9M2 10h11M2 13h7"/>
            </svg>
          </button>
        </nav>
      </div>

      {/* Center search */}
      <div style={{
        flex: 1, maxWidth: 400, margin: '0 auto',
        display: 'flex', alignItems: 'center', gap: 6,
        background: 'var(--bg-form)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius)', padding: '0 10px', height: 28,
      }}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ opacity: 0.5, flexShrink: 0 }}>
          <circle cx="7" cy="7" r="4"/><path d="M11 11l3 3"/>
        </svg>
        <input
          type="text"
          placeholder="Search integrations, credentials, logs..."
          style={{
            background: 'none', border: 'none', outline: 'none', height: '100%',
            fontSize: 12, color: 'var(--text-primary)', flex: 1, width: '100%', padding: 0,
          }}
        />
      </div>

      {/* Right zone */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0, marginLeft: 'auto' }}>
        <button className="hbtn" title="Create new">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M8 3v10M3 8h10"/>
          </svg>
        </button>
        <div style={{ width: 1, height: 18, background: 'var(--border)', margin: '0 4px', flexShrink: 0 }} />
        <button className="hbtn" title="Notifications">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 2a4 4 0 0 1 4 4v3l1 1v1H3v-1l1-1V6a4 4 0 0 1 4-4zM6.5 13a1.5 1.5 0 0 0 3 0"/>
          </svg>
        </button>

        {/* Workspace selector */}
        {workspaces.length > 0 && (
          <select
            value={currentWorkspaceId ?? ''}
            onChange={(e) => setCurrentWorkspace(e.target.value)}
            style={{
              height: 28, padding: '0 8px', fontSize: 12, width: 'auto', minWidth: 120,
              background: 'var(--bg-elevated)', border: '1px solid var(--border)',
              borderRadius: 'var(--radius)', color: 'var(--text-primary)',
              cursor: 'pointer', fontWeight: 500,
            }}
          >
            {workspaces.map((ws) => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
          </select>
        )}

        {/* Avatar + dropdown */}
        <div ref={menuRef} style={{ position: 'relative' }}>
          <div
            onClick={() => setMenuOpen((v) => !v)}
            title={user?.full_name ?? user?.email ?? 'User'}
            style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'linear-gradient(135deg, #5547BE, #A99BFF)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, fontWeight: 700, color: '#fff', cursor: 'pointer', flexShrink: 0,
            }}
          >
            {initials}
          </div>

          {menuOpen && (
            <div style={{
              position: 'absolute', right: 0, top: '100%', marginTop: 6,
              background: 'var(--bg-surface)', border: '1px solid var(--border)',
              borderRadius: 6, boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
              minWidth: 180, zIndex: 200, overflow: 'hidden',
            }}>
              <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, fontWeight: 600 }}>{user?.full_name ?? 'User'}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{user?.email}</div>
              </div>
              <button
                onClick={() => { setMenuOpen(false); authService.logout().finally(() => { logout(); navigate({ to: '/login' }) }) }}
                style={{ width: '100%', textAlign: 'left', padding: '10px 14px', fontSize: 13, color: 'var(--error)', background: 'none', cursor: 'pointer' }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
