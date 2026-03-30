import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { authService } from '@/services/auth-service'

export const Route = createFileRoute('/_auth/register')({
  component: RegisterPage,
})

function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      await authService.register(email, password, fullName)
      await navigate({ to: '/login' })
    } catch { setError('Registration failed. Email may already be in use.') }
    finally { setLoading(false) }
  }

  return (
    <div style={{ padding: 32, border: '1px solid var(--border)', borderRadius: 12, minWidth: 360, background: 'var(--bg-surface)' }}>
      <h1 style={{ color: 'var(--accent)', marginBottom: 24, fontSize: 22, fontWeight: 700 }}>Create Account</h1>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        {error && <p style={{ color: 'var(--error)', fontSize: 13 }}>{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Creating…' : 'Create Account'}
        </button>
      </form>
      <p style={{ marginTop: 16, fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
        Already have an account? <a href="/login" style={{ color: 'var(--accent)' }}>Sign In</a>
      </p>
    </div>
  )
}
