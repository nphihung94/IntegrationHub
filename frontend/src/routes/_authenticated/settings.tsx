import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth-store'
import { workspaceService, type WorkspaceMember } from '@/services/workspace-service'

export const Route = createFileRoute('/_authenticated/settings')({
  component: SettingsPage,
})

const ROLE_LABELS: Record<number, string> = { 1: 'Member', 5: 'Admin', 10: 'Owner' }

function SettingsPage() {
  const [tab, setTab] = useState<'general' | 'members'>('general')
  const workspace = useAuthStore(s => s.workspace)
  const qc = useQueryClient()

  const wsId = workspace?.id ?? ''

  const wsQuery = useQuery({
    queryKey: ['workspace', wsId],
    queryFn: () => workspaceService.get(wsId),
    enabled: !!wsId,
  })
  const membersQuery = useQuery({
    queryKey: ['workspace-members', wsId],
    queryFn: () => workspaceService.listMembers(wsId),
    enabled: tab === 'members' && !!wsId,
  })

  const ws = wsQuery.data ?? workspace

  // General tab state
  const [wsName, setWsName] = useState('')
  const [nameEditing, setNameEditing] = useState(false)
  const [nameError, setNameError] = useState('')

  const updateMut = useMutation({
    mutationFn: (name: string) => workspaceService.update(wsId, { name }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['workspace', wsId] }); setNameEditing(false) },
    onError: (e: Error) => setNameError(e.message),
  })

  // Members tab state
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState(1)
  const [inviteError, setInviteError] = useState('')

  const inviteMut = useMutation({
    mutationFn: () => workspaceService.inviteMember(wsId, inviteEmail, inviteRole),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['workspace-members', wsId] }); setInviteEmail('') },
    onError: (e: Error) => setInviteError(e.message),
  })
  const removeMut = useMutation({
    mutationFn: (userId: string) => workspaceService.removeMember(wsId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workspace-members', wsId] }),
  })

  const inputStyle: React.CSSProperties = { width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, color: 'var(--text-primary)', outline: 'none' }
  const labelStyle: React.CSSProperties = { fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block', fontWeight: 500 }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Settings</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>Manage your workspace configuration and members.</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', padding: '0 20px', background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        {(['general', 'members'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 16px', fontSize: 13, fontWeight: tab === t ? 600 : 500, color: tab === t ? 'var(--accent)' : 'var(--text-muted)', borderBottom: `2px solid ${tab === t ? 'var(--accent)' : 'transparent'}`, background: 'none', cursor: 'pointer', textTransform: 'capitalize' }}>{t}</button>
        ))}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
        {tab === 'general' && ws && (
          <div style={{ maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Workspace identity */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>Workspace</div>
              <div>
                <label style={labelStyle}>Name</label>
                {nameEditing ? (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input style={{ ...inputStyle, flex: 1 }} value={wsName} onChange={e => setWsName(e.target.value)} autoFocus />
                    <button className="btn btn-primary" style={{ height: 32, padding: '0 14px', fontSize: 12 }} disabled={!wsName.trim() || updateMut.isPending} onClick={() => updateMut.mutate(wsName)}>Save</button>
                    <button className="btn-sm btn-stroked" onClick={() => setNameEditing(false)}>Cancel</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', background: 'var(--bg-elevated)', color: 'var(--text-secondary)', height: 32 }}>{ws.name}</div>
                    <button className="btn-sm btn-stroked" onClick={() => { setWsName(ws.name); setNameEditing(true) }}>Edit</button>
                  </div>
                )}
                {nameError && <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 3 }}>{nameError}</div>}
              </div>
              {[{ label: 'Slug', val: ws.slug }, { label: 'Workspace ID', val: ws.id }, { label: 'Plan', val: ws.plan.toUpperCase() }].map(({ label, val }) => (
                <div key={label}>
                  <label style={labelStyle}>{label}</label>
                  <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', background: 'var(--bg-elevated)', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', fontSize: 11, height: 32 }}>{val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'members' && (
          <div style={{ maxWidth: 680, display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Invite */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Invite Member</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input style={{ ...inputStyle, flex: 1 }} placeholder="colleague@example.com" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} type="email" />
                <select style={{ height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 13, outline: 'none', width: 110 }}
                  value={inviteRole} onChange={e => setInviteRole(Number(e.target.value))}>
                  <option value={1}>Member</option>
                  <option value={5}>Admin</option>
                </select>
                <button className="btn btn-primary" style={{ height: 32, padding: '0 16px', fontSize: 12, flexShrink: 0 }} disabled={!inviteEmail.trim() || inviteMut.isPending} onClick={() => inviteMut.mutate()}>
                  {inviteMut.isPending ? 'Inviting…' : 'Invite'}
                </button>
              </div>
              {inviteError && <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 6 }}>{inviteError}</div>}
            </div>

            {/* Members list */}
            <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', fontSize: 13, fontWeight: 600 }}>
                Members {membersQuery.data ? `(${membersQuery.data.length})` : ''}
              </div>
              {membersQuery.isLoading ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>Loading…</div>
              ) : (membersQuery.data ?? []).map((m: WorkspaceMember) => {
                const ue = m.user_export as Record<string, unknown>
                return (
                  <div key={m.id} style={{ padding: '12px 16px', borderBottom: '1px solid rgba(0,0,0,0.04)', display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--accent-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: 'var(--accent)', flexShrink: 0 }}>
                      {String(ue.email ?? '?')[0].toUpperCase()}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500 }}>{String(ue.full_name ?? ue.email ?? '—')}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{String(ue.email ?? '')}</div>
                    </div>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-secondary)', fontWeight: 500 }}>{ROLE_LABELS[m.role] ?? `Role ${m.role}`}</span>
                    {m.role < 10 && (
                      <button className="btn-sm" style={{ fontSize: 11, color: 'var(--error)', background: 'var(--error-bg)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 'var(--radius)', padding: '0 10px', height: 26, cursor: 'pointer' }}
                        onClick={() => removeMut.mutate(m.user_id)}>Remove</button>
                    )}
                  </div>
                )
              })}
              {!membersQuery.isLoading && (membersQuery.data ?? []).length === 0 && (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No members yet.</div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
