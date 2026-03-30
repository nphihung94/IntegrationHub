import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { integrationService } from '@/services/integration-service'
import type { Integration } from '@/types/api-types'

interface Props {
  integration: Integration
  onClose: () => void
}

type ExecResult = {
  status: number
  response_status: number | null
  response_body: unknown
  duration_ms: number
  error_message: string | null
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const

const inputStyle = {
  width: '100%', height: 32, padding: '0 10px', background: 'var(--bg-form)',
  border: '1px solid var(--border)', borderRadius: 'var(--radius)',
  fontSize: 13, color: 'var(--text-primary)', outline: 'none',
} as const

const labelStyle = {
  fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, display: 'block',
} as const

const METHOD_COLORS: Record<string, string> = {
  GET: '#0EA5E9', POST: '#22C55E', PUT: '#F59E0B', PATCH: '#A78BFA', DELETE: '#EF4444',
}
const METHOD_BG: Record<string, string> = {
  GET: 'rgba(14,165,233,0.1)', POST: 'rgba(34,197,94,0.1)',
  PUT: 'rgba(245,158,11,0.1)', PATCH: 'rgba(167,139,250,0.1)', DELETE: 'rgba(239,68,68,0.1)',
}

function isValidJson(s: string) {
  if (!s.trim()) return true
  try { JSON.parse(s); return true } catch { return false }
}

export function ExecuteIntegrationModal({ integration, onClose }: Props) {
  const cfg = integration.config as Record<string, unknown>
  const [method, setMethod] = useState<string>('POST')
  const [path, setPath] = useState('')
  const [payload, setPayload] = useState('')
  const [headers, setHeaders] = useState('')
  const [result, setResult] = useState<ExecResult | null>(null)

  const payloadError = !isValidJson(payload)
  const headersError = !isValidJson(headers)

  const execMut = useMutation({
    mutationFn: () => integrationService.execute(integration.id, {
      method,
      path,
      payload: payload.trim() ? JSON.parse(payload) : {},
      headers: headers.trim() ? JSON.parse(headers) : {},
    }),
    onSuccess: (data) => setResult(data as ExecResult),
  })

  const isSuccess = result && result.response_status != null && result.response_status < 400
  const canSubmit = !payloadError && !headersError && !execMut.isPending

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: 600, maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>

        {/* Header */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Execute</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace' }}>{integration.name}</span>
          </div>
          <button className="hbtn" onClick={onClose} style={{ width: 28, height: 28 }}>
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" style={{ width: 14, height: 14 }}><path d="M4 4l8 8M12 4l-8 8"/></svg>
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>

          {/* Base URL info */}
          {cfg.base_url != null && (
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'JetBrains Mono, monospace', padding: '6px 10px', background: 'var(--bg-elevated)', borderRadius: 'var(--radius)' }}>
              Base: {String(cfg.base_url)}
            </div>
          )}

          {/* Method + Path */}
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ width: 110 }}>
              <label style={labelStyle}>Method</label>
              <select
                style={{ ...inputStyle, height: 32, fontFamily: 'JetBrains Mono, monospace', fontSize: 12, fontWeight: 600, color: METHOD_COLORS[method], background: METHOD_BG[method] }}
                value={method}
                onChange={e => setMethod(e.target.value)}
              >
                {METHODS.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div style={{ flex: 1 }}>
              <label style={labelStyle}>Path</label>
              <input
                style={{ ...inputStyle, fontFamily: 'JetBrains Mono, monospace', fontSize: 12 }}
                value={path}
                onChange={e => setPath(e.target.value)}
                placeholder="/path/to/resource"
              />
            </div>
          </div>

          {/* Payload */}
          {['POST', 'PUT', 'PATCH'].includes(method) && (
            <div>
              <label style={labelStyle}>Payload (JSON)</label>
              <textarea
                style={{
                  width: '100%', minHeight: 100, padding: '8px 10px',
                  background: 'var(--bg-form)', border: `1px solid ${payloadError && payload.trim() ? 'var(--error)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-primary)',
                  fontFamily: 'JetBrains Mono, monospace', outline: 'none', resize: 'vertical', lineHeight: 1.5,
                }}
                value={payload}
                onChange={e => setPayload(e.target.value)}
                placeholder={'{\n  "key": "value"\n}'}
              />
              {payloadError && payload.trim() && <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 2 }}>Invalid JSON</div>}
            </div>
          )}

          {/* Headers */}
          <div>
            <label style={labelStyle}>Headers (JSON, optional)</label>
            <textarea
              style={{
                width: '100%', minHeight: 60, padding: '8px 10px',
                background: 'var(--bg-form)', border: `1px solid ${headersError && headers.trim() ? 'var(--error)' : 'var(--border)'}`,
                borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-primary)',
                fontFamily: 'JetBrains Mono, monospace', outline: 'none', resize: 'vertical', lineHeight: 1.5,
              }}
              value={headers}
              onChange={e => setHeaders(e.target.value)}
              placeholder={'{ "X-Custom": "value" }'}
            />
            {headersError && headers.trim() && <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 2 }}>Invalid JSON</div>}
          </div>

          {/* Result */}
          {result && (
            <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
              <div style={{
                padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8,
                background: isSuccess ? 'var(--success-bg)' : 'var(--error-bg)',
                borderBottom: '1px solid var(--border)',
              }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: isSuccess ? 'var(--success)' : 'var(--error)' }}>
                  {result.response_status ?? (result.error_message ? 'Error' : '—')}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{result.duration_ms}ms</span>
                {result.error_message && <span style={{ fontSize: 11, color: 'var(--error)' }}>{result.error_message}</span>}
              </div>
              {result.response_body != null && (
                <pre style={{ padding: 12, fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-secondary)', background: 'var(--bg-base)', overflowX: 'auto', maxHeight: 200, lineHeight: 1.5 }}>
                  {JSON.stringify(result.response_body as object, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn-sm btn-stroked" onClick={onClose}>Close</button>
          <button
            className="btn btn-primary"
            style={{ height: 32, minWidth: 90 }}
            disabled={!canSubmit}
            onClick={() => { setResult(null); execMut.mutate() }}
          >
            {execMut.isPending ? 'Running…' : '▶ Execute'}
          </button>
        </div>
      </div>
    </div>
  )
}
