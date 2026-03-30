import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { integrationService } from '@/services/integration-service'
import { ModalDialog } from '@/components/ui/modal-dialog'
import { SkeletonRow } from '@/components/ui/skeleton-loader'
import { STATUS } from '@/types/api-types'
import type { Integration } from '@/types/api-types'
import { NewIntegrationWizard } from '@/components/integrations/new-integration-wizard'
import { EditIntegrationModal } from '@/components/integrations/edit-integration-modal'
import { ExecuteIntegrationModal } from '@/components/integrations/execute-integration-modal'

export const Route = createFileRoute('/_authenticated/integrations/')({
  component: IntegrationsPage,
})

const EMPTY_FORM = { name: '', type: 'rest_api', auth_method: 'api_key', base_url: '' }

const SvgPlus = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M8 3v10M3 8h10"/></svg>
)
const SvgSearch = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ flexShrink: 0 }}><circle cx="7" cy="7" r="4"/><path d="M11 11l3 3"/></svg>
)
const SvgChevron = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M4 6l4 4 4-4"/></svg>
)
const SvgIntIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 18, height: 18 }}>
    <path d="M2 8h4M10 8h4M6 5l-2 3 2 3M10 5l2 3-2 3"/>
  </svg>
)
const SvgPlay = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 12, height: 12 }}>
    <path d="M5 3l8 5-8 5V3z" fill="currentColor" stroke="none"/>
  </svg>
)
const SvgInfo = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ width: 14, height: 14 }}>
    <circle cx="8" cy="8" r="6"/><path d="M8 7v3"/><circle cx="8" cy="5.5" r=".5" fill="currentColor" stroke="none"/>
  </svg>
)
const SvgDotsV = () => (
  <svg viewBox="0 0 16 16" fill="none" style={{ width: 14, height: 14 }}>
    <circle cx="8" cy="3.5" r=".8" fill="currentColor"/><circle cx="8" cy="8" r=".8" fill="currentColor"/><circle cx="8" cy="12.5" r=".8" fill="currentColor"/>
  </svg>
)

function IntegrationsPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'wizard' | 'scratch'>('wizard')
  const [form, setForm] = useState(EMPTY_FORM)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [editTarget, setEditTarget] = useState<Integration | null>(null)
  const [executeTarget, setExecuteTarget] = useState<Integration | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const { data: integrations = [], isLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: () => integrationService.list(),
  })

  const createMut = useMutation({
    mutationFn: () => integrationService.create({
      name: form.name, type: form.type, auth_method: form.auth_method,
      config: { base_url: form.base_url, timeout_ms: 10000, retry_count: 3 },
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['integrations'] })
      setOpen(false)
      setMode('wizard')
      setForm(EMPTY_FORM)
    },
  })

  const pauseResumeMut = useMutation({
    mutationFn: (item: Integration) => item.status === STATUS.ACTIVE
      ? integrationService.pause(item.id)
      : integrationService.resume(item.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['integrations'] }); setMenuOpenId(null) },
  })

  const deleteMut = useMutation({
    mutationFn: (id: string) => integrationService.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['integrations'] }); setDeleteConfirmId(null) },
  })

  const statusNumMap: Record<string, number> = { active: STATUS.ACTIVE, inactive: STATUS.PAUSED, error: STATUS.ERROR }

  const filtered = integrations.filter((i) => {
    const matchSearch = !search || i.name.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === 'all' || i.status === statusNumMap[statusFilter]
    return matchSearch && matchStatus
  })

  const activeCount = integrations.filter((i) => i.status === STATUS.ACTIVE).length
  const errorCount = integrations.filter((i) => i.status === STATUS.ERROR).length
  const disabledCount = integrations.filter((i) => i.status === STATUS.PAUSED).length

  const authTypeColor: Record<string, string> = {
    api_key: 'badge-type', jwt: 'badge-warning', oauth2: 'badge-active', basic: 'badge-active', none: '',
  }
  const integTypeColor: Record<string, string> = {
    rest_api: 'badge-method-get', oauth2_app: 'badge-type', webhook_outbound: 'badge-warning',
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
      {/* Toolbar */}
      <div style={{
        padding: '12px 20px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
        background: 'var(--bg-surface)',
      }}>
        <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', flex: 1 }}>Integrations</span>
        <button className="btn-sm btn-stroked">Export</button>
        <button className="btn btn-primary" onClick={() => { setMode('wizard'); setOpen(true) }}>
          <SvgPlus /> New Integration
        </button>
      </div>

      {/* Filter bar */}
      <div style={{
        padding: '8px 20px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-surface)',
        display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
      }}>
        <div style={{
          height: 28, display: 'flex', alignItems: 'center', gap: 6,
          background: 'var(--bg-elevated)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '0 10px', minWidth: 200,
        }}>
          <SvgSearch />
          <input
            type="text" placeholder="Filter by name, target, type…"
            value={search} onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, background: 'none', border: 'none', outline: 'none', fontSize: 12, height: '100%', padding: 0, width: '100%' }}
          />
        </div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <select
            value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              height: 28, padding: '0 24px 0 8px', background: 'var(--bg-elevated)',
              border: '1px solid var(--border)', borderRadius: 'var(--radius)',
              color: 'var(--text-secondary)', fontSize: 12, cursor: 'pointer', appearance: 'none',
              width: 'auto',
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="error">Error</option>
          </select>
          <span style={{ position: 'absolute', right: 6, pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
            <SvgChevron />
          </span>
        </div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <select style={{
            height: 28, padding: '0 24px 0 8px', background: 'var(--bg-surface)',
            border: '1px solid var(--border)', borderRadius: 'var(--radius)',
            color: 'var(--text-secondary)', fontSize: 12, cursor: 'pointer', appearance: 'none',
            width: 'auto',
          }}>
            <option>All Types</option>
            <option>REST</option>
            <option>OAuth2</option>
            <option>Webhook</option>
          </select>
          <span style={{ position: 'absolute', right: 6, pointerEvents: 'none', display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>
            <SvgChevron />
          </span>
        </div>
      </div>

      {/* Stats strip */}
      <div style={{
        padding: '10px 20px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: 20, flexShrink: 0,
        background: 'var(--bg-surface)',
      }}>
        {[
          { dot: 'var(--success)', val: activeCount, lbl: 'Active' },
          { dot: 'var(--text-muted)', val: disabledCount, lbl: 'Disabled' },
          { dot: 'var(--error)', val: errorCount, lbl: 'Error' },
          { dot: undefined, val: '—', lbl: 'Executions today' },
          { dot: undefined, val: '—', lbl: 'Success rate', green: true },
        ].map(({ dot, val, lbl, green }, idx) => (
          <div key={lbl} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {idx > 0 && <div style={{ width: 1, height: 20, background: 'var(--border)', marginRight: 12 }} />}
            {dot && <span style={{ width: 8, height: 8, borderRadius: '50%', background: dot, flexShrink: 0 }} />}
            <span style={{ fontSize: 16, fontWeight: 700, color: green ? 'var(--success)' : undefined }}>{val}</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{lbl}</span>
          </div>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {isLoading && [1, 2, 3].map((i) => <SkeletonRow key={i} cols={5} />)}
          {filtered.map((item) => {
            const isActive = item.status === STATUS.ACTIVE
            const isError = item.status === STATUS.ERROR
            const dotColor = isActive ? 'var(--success)' : isError ? 'var(--error)' : 'var(--text-muted)'
            const dotShadow = isActive ? '0 0 0 2px rgba(34,197,94,0.2)' : isError ? '0 0 0 2px rgba(239,68,68,0.2)' : undefined
            const baseUrl = (item.config?.base_url as string) ?? ''
            const credName = (item.credential_export as Record<string, unknown>)?.name as string | undefined
            const lastRun = item.data?.last_executed_at != null
              ? new Date(Number(item.data.last_executed_at) * 1000).toLocaleString()
              : '—'
            return (
              <div key={item.id} style={{
                background: 'var(--bg-surface)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', padding: '12px 16px',
                display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer',
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 'var(--radius)',
                  background: 'var(--bg-elevated)', border: '1px solid var(--border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  color: 'var(--accent)',
                }}>
                  <SvgIntIcon />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>
                    <Link to="/integrations/$integrationId" params={{ integrationId: item.id }}
                      style={{ color: 'var(--text-primary)' }}>
                      {item.name}
                    </Link>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className={`badge ${integTypeColor[item.type] ?? 'badge-type'}`}>{item.type.replace(/_/g, ' ')}</span>
                    {baseUrl && <span>→ {baseUrl}</span>}
                    {credName && <><span>·</span><span>{credName}</span></>}
                  </div>
                </div>
                {/* Stats columns */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
                  {[
                    { val: '—', lbl: 'Today' },
                    { val: '—', lbl: 'Success' },
                    { val: '—', lbl: 'p50' },
                    { val: lastRun, lbl: 'Last run' },
                  ].map(({ val, lbl }) => (
                    <div key={lbl} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}>
                      <span style={{ fontSize: 12, fontWeight: 600 }}>{val}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{lbl}</span>
                    </div>
                  ))}
                  {/* Status dot */}
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor, boxShadow: dotShadow, flexShrink: 0 }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <button
                    style={{
                      height: 28, padding: '0 10px', borderRadius: 'var(--radius)',
                      border: '1px solid var(--border)', background: 'transparent',
                      color: 'var(--text-secondary)', fontSize: 11, fontWeight: 600,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5,
                    }}
                    onClick={(e) => { e.preventDefault(); setExecuteTarget(item) }}
                  >
                    <SvgPlay /> Run
                  </button>
                  <Link to="/integrations/$integrationId" params={{ integrationId: item.id }} className="hbtn" title="Details" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <SvgInfo />
                  </Link>
                  <div style={{ position: 'relative' }}>
                    <button className="hbtn" onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpenId === item.id ? null : item.id) }}>
                      <SvgDotsV />
                    </button>
                    {menuOpenId === item.id && (
                      <>
                        <div style={{ position: 'fixed', inset: 0, zIndex: 49 }} onClick={() => setMenuOpenId(null)} />
                        <div style={{
                          position: 'absolute', right: 0, top: '100%', marginTop: 4,
                          background: 'var(--bg-surface)', border: '1px solid var(--border)',
                          borderRadius: 'var(--radius)', boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
                          zIndex: 50, minWidth: 140, overflow: 'hidden',
                        }}>
                          {[
                            { label: 'Edit', action: () => { setEditTarget(item); setMenuOpenId(null) } },
                            { label: item.status === STATUS.ACTIVE ? 'Pause' : 'Resume', action: () => pauseResumeMut.mutate(item) },
                            { label: 'Delete', action: () => { setDeleteConfirmId(item.id); setMenuOpenId(null) }, danger: true },
                          ].map(({ label, action, danger }) => (
                            <button key={label} onClick={action} style={{
                              display: 'block', width: '100%', textAlign: 'left',
                              padding: '8px 14px', fontSize: 12, background: 'none', border: 'none',
                              cursor: 'pointer', color: danger ? 'var(--error)' : 'var(--text-primary)',
                            }}
                              onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-elevated)')}
                              onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                            >{label}</button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
          {!isLoading && filtered.length === 0 && (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              {search ? 'No integrations match your search.' : 'No integrations yet. Create one to get started.'}
            </div>
          )}
        </div>
      </div>

      {/* Delete confirm */}
      {deleteConfirmId && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 360, padding: 24 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Delete Integration</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
              Permanently delete <strong>{integrations.find(i => i.id === deleteConfirmId)?.name}</strong>? This cannot be undone.
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={() => setDeleteConfirmId(null)}>Cancel</button>
              <button
                className="btn btn-primary"
                style={{ height: 32, background: 'var(--error)', opacity: deleteMut.isPending ? 0.7 : 1 }}
                disabled={deleteMut.isPending}
                onClick={() => deleteMut.mutate(deleteConfirmId)}
              >
                {deleteMut.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editTarget && <EditIntegrationModal integration={editTarget} onClose={() => setEditTarget(null)} />}
      {executeTarget && <ExecuteIntegrationModal integration={executeTarget} onClose={() => setExecuteTarget(null)} />}

      <ModalDialog
        open={open}
        onClose={() => { setOpen(false); setMode('wizard'); setForm(EMPTY_FORM) }}
        title={mode === 'wizard' ? 'New Integration' : 'New Integration — From Scratch'}
        width={mode === 'wizard' ? 520 : 480}
      >
        {mode === 'wizard' ? (
          <NewIntegrationWizard
            onClose={() => { setOpen(false); setMode('wizard') }}
            onScratch={() => setMode('scratch')}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Name</label>
              <input placeholder="My API Integration" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="rest_api">REST API</option>
                <option value="oauth2_app">OAuth2 App</option>
                <option value="webhook_outbound">Webhook Outbound</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Auth Method</label>
              <select value={form.auth_method} onChange={(e) => setForm({ ...form, auth_method: e.target.value })}>
                <option value="api_key">API Key</option>
                <option value="jwt">JWT</option>
                <option value="oauth2">OAuth2</option>
                <option value="basic">Basic</option>
                <option value="none">None</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>Base URL</label>
              <input placeholder="https://api.example.com" value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })} />
            </div>
            {createMut.isError && <p style={{ color: 'var(--error)', fontSize: 12 }}>Failed to create integration</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn-sm btn-stroked" onClick={() => setMode('wizard')}>Back</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => createMut.mutate()}
                disabled={createMut.isPending || !form.name || !form.base_url}>
                {createMut.isPending ? 'Creating…' : 'Create Integration'}
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  )
}
