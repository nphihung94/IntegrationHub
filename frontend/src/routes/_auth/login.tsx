import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { authService } from '@/services/auth-service'
import { workspaceService } from '@/services/workspace-service'
import { useAuthStore } from '@/stores/auth-store'

export const Route = createFileRoute('/_auth/login')({
  component: LoginPage,
})

function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { setToken, setUser, setWorkspace } = useAuthStore()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      // Step 1: initial login (no workspace_id) to get a token for workspace lookup
      const tokenData = await authService.login(email, password)
      setToken(tokenData.access_token)

      // Step 2: fetch user's workspaces and re-login with the first workspace_id
      const workspaces = await workspaceService.listMine()
      if (workspaces.length > 0) {
        const wsId = workspaces[0].id
        const wsToken = await authService.login(email, password, wsId)
        setToken(wsToken.access_token)
        setWorkspace(workspaces[0])
      }

      try {
        const me = await authService.getMe()
        setUser(me)
      } catch {
        // non-fatal
      }
      navigate({ to: '/dashboard' })
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(detail || 'Invalid email or password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'var(--bg-base)' }}>
      {/* Top bar */}
      <div style={{
        height: 42, display: 'flex', alignItems: 'center', padding: '0 20px',
        borderBottom: '1px solid var(--border)', flexShrink: 0, background: 'var(--bg-surface)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 24, height: 24, borderRadius: 5,
            background: 'linear-gradient(135deg, var(--accent), #A99BFF)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 2l3 5H5l3-5zM5 9h6v5H5z"/>
            </svg>
          </div>
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '-0.02em' }}>IntegrationHub</span>
        </div>
      </div>

      {/* Auth card */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <div style={{ width: '100%', maxWidth: 380 }}>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 4 }}>
            Sign in to your workspace
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 24 }}>
            Access your IntegrationHub account
          </div>

          {/* OAuth buttons — vertical stack, GitHub first */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
            <button type="button" style={{
              height: 36, borderRadius: 'var(--radius)', border: '1px solid var(--border)',
              background: 'var(--bg-surface)', color: 'var(--text-primary)',
              fontSize: 13, fontWeight: 500, cursor: 'not-allowed', opacity: 0.7,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }} title="GitHub login — coming soon">
              <svg viewBox="0 0 16 16" fill="currentColor" width="16" height="16">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
              </svg>
              Continue with GitHub
            </button>
            <button type="button" style={{
              height: 36, borderRadius: 'var(--radius)', border: '1px solid var(--border)',
              background: 'var(--bg-surface)', color: 'var(--text-primary)',
              fontSize: 13, fontWeight: 500, cursor: 'not-allowed', opacity: 0.7,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            }} title="Google login — coming soon">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path fill="#4285F4" d="M23.7 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.59a5.64 5.64 0 0 1-2.44 3.7v3.07h3.95c2.31-2.13 3.6-5.27 3.6-9.01z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.95-3.07c-1.08.72-2.45 1.15-4 1.15-3.07 0-5.67-2.07-6.6-4.86H1.35v3.17A12 12 0 0 0 12 24z"/>
                <path fill="#FBBC05" d="M5.4 14.31A7.19 7.19 0 0 1 5 12c0-.8.14-1.58.4-2.31V6.52H1.35A12 12 0 0 0 0 12c0 1.93.46 3.76 1.35 5.48l4.05-3.17z"/>
                <path fill="#EA4335" d="M12 4.75c1.73 0 3.28.6 4.5 1.77l3.37-3.37C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.35 6.52l4.05 3.17C6.33 6.82 8.93 4.75 12 4.75z"/>
              </svg>
              Continue with Google
            </button>
          </div>

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '16px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>or sign in with email</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
          </div>

          {/* Error banner */}
          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 12px', marginBottom: 16,
              background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)',
              borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--error)',
            }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                <circle cx="8" cy="8" r="6"/><path d="M8 5v3M8 10.5v.5"/>
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Email address
              </label>
              <input
                type="email" placeholder="you@company.com"
                value={email} onChange={(e) => setEmail(e.target.value)} required
                style={{ height: 36 }}
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
                Password
              </label>
              <input
                type="password" placeholder="••••••••••••"
                value={password} onChange={(e) => setPassword(e.target.value)} required
                style={{ height: 36 }}
              />
            </div>

            {/* Remember me + forgot password */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                  style={{ width: 'auto', height: 'auto', padding: 0 }}
                />
                Remember me for 30 days
              </label>
              <span style={{ fontSize: 12, color: 'var(--accent)', cursor: 'pointer' }}>Forgot password?</span>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', height: 36 }}>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="6" width="10" height="7" rx="1"/><path d="M5 6V5a3 3 0 0 1 6 0v1"/>
              </svg>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>

          <div style={{ marginTop: 16, textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
            Don't have an account? <a href="/register" style={{ color: 'var(--accent)' }}>Create workspace</a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 11, color: 'var(--text-muted)', marginTop: 20 }}>
            <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="6" width="10" height="7" rx="1"/><path d="M5 6V5a3 3 0 0 1 6 0v1"/>
            </svg>
            Secured · Access tokens expire in 15 min
          </div>
        </div>
      </div>
    </div>
  )
}
