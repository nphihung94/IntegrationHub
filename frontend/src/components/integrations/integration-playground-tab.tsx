import { useState } from 'react'
import { integrationService } from '@/services/integration-service'
import type { Integration } from '@/types/api-types'
import type { AppDef, AppCapability } from '@/data/app-catalog'

interface Props {
  integration: Integration
  app: AppDef | null   // null = no catalog match, show generic executor
}

interface RunResult {
  status: number
  response_status: number | null
  response_body: unknown
  duration_ms: number
  error_message: string | null
}

const METHOD_COLOR: Record<string, string> = {
  GET: '#0EA5E9', POST: '#22C55E', PUT: '#F59E0B', PATCH: '#A78BFA', DELETE: '#EF4444',
}
const METHOD_BG: Record<string, string> = {
  GET: 'rgba(14,165,233,0.1)', POST: 'rgba(34,197,94,0.1)',
  PUT: 'rgba(245,158,11,0.1)', PATCH: 'rgba(167,139,250,0.1)', DELETE: 'rgba(239,68,68,0.1)',
}

/** Replace {param} placeholders with input values */
function resolvePath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_, k) => params[k] ?? `{${k}}`)
}

/** Extract {param} names from a path template */
function extractParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map(m => m[1])
}

function isValidJson(s: string) {
  if (!s.trim()) return true
  try { JSON.parse(s); return true } catch { return false }
}

interface CapabilityCardProps {
  cap: AppCapability
  integration: Integration
}

function CapabilityCard({ cap, integration }: CapabilityCardProps) {
  const params = extractParams(cap.path ?? '')
  const initParams = Object.fromEntries(params.map(p => [p, '']))
  const [pathParams, setPathParams] = useState<Record<string, string>>(initParams)
  const [payload, setPayload] = useState(
    cap.examplePayload ? JSON.stringify(cap.examplePayload, null, 2) : ''
  )
  const [result, setResult] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)

  const resolvedPath = resolvePath(cap.path ?? '', pathParams)
  const payloadError = !isValidJson(payload)
  const isSuccess = result && result.response_status != null && result.response_status < 400

  const run = async () => {
    setRunning(true)
    setResult(null)
    try {
      const res = await integrationService.execute(integration.id, {
        method: cap.method,
        path: resolvedPath,
        payload: payload.trim() && !payloadError ? JSON.parse(payload) : {},
      }) as RunResult
      setResult(res)
    } catch (e) {
      setResult({ status: -10, response_status: null, response_body: null, duration_ms: 0, error_message: String(e) })
    } finally {
      setRunning(false)
    }
  }

  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
      {/* Card header */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
        {cap.method && (
          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 6, fontFamily: 'JetBrains Mono, monospace', background: METHOD_BG[cap.method], color: METHOD_COLOR[cap.method], flexShrink: 0 }}>
            {cap.method}
          </span>
        )}
        <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{cap.action}</span>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cap.description}</span>
      </div>

      {/* Path + params */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg-elevated)' }}>
        <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--text-secondary)', marginBottom: params.length ? 10 : 0, wordBreak: 'break-all' }}>
          <span style={{ color: 'var(--text-muted)', marginRight: 6 }}>PATH</span>
          {resolvedPath || '/'}
        </div>
        {params.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {params.map(p => (
              <div key={p}>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 3, fontFamily: 'JetBrains Mono, monospace' }}>{p}</div>
                <input
                  style={{ width: '100%', height: 28, padding: '0 8px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text-primary)', outline: 'none', fontFamily: 'JetBrains Mono, monospace' }}
                  value={pathParams[p]}
                  onChange={e => setPathParams(prev => ({ ...prev, [p]: e.target.value }))}
                  placeholder={p}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Payload (POST/PUT/PATCH only) */}
      {cap.method && ['POST', 'PUT', 'PATCH'].includes(cap.method) && (
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Request Body</div>
          <textarea
            style={{
              width: '100%', minHeight: 90, padding: '8px 10px',
              background: 'var(--bg-form)', border: `1px solid ${payloadError && payload.trim() ? 'var(--error)' : 'var(--border)'}`,
              borderRadius: 'var(--radius)', fontSize: 11, color: 'var(--text-primary)',
              fontFamily: 'JetBrains Mono, monospace', outline: 'none', resize: 'vertical', lineHeight: 1.5,
            }}
            value={payload}
            onChange={e => setPayload(e.target.value)}
            placeholder="{}"
          />
          {payloadError && payload.trim() && <div style={{ fontSize: 11, color: 'var(--error)', marginTop: 2 }}>Invalid JSON</div>}
        </div>
      )}

      {/* Result */}
      {result && (
        <div style={{ borderBottom: '1px solid var(--border)' }}>
          <div style={{
            padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10,
            background: isSuccess ? 'rgba(34,197,94,0.06)' : 'var(--error-bg)',
          }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: isSuccess ? 'var(--success)' : 'var(--error)' }}>
              {result.response_status ?? 'Error'}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{result.duration_ms}ms</span>
            {result.error_message && <span style={{ fontSize: 11, color: 'var(--error)' }}>{result.error_message}</span>}
          </div>
          {result.response_body != null && (
            <pre style={{ margin: 0, padding: '10px 16px', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-secondary)', background: 'var(--bg-base)', maxHeight: 180, overflowY: 'auto', lineHeight: 1.55 }}>
              {JSON.stringify(result.response_body as object, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Run footer */}
      <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'flex-end' }}>
        <button
          className="btn btn-primary"
          style={{ height: 30, fontSize: 12, padding: '0 16px', minWidth: 80 }}
          disabled={running || payloadError}
          onClick={run}
        >
          {running ? 'Running…' : '▶ Run'}
        </button>
      </div>
    </div>
  )
}

/** Generic single-call executor shown when no catalog match */
function GenericExecutor({ integration }: { integration: Integration }) {
  const [method, setMethod] = useState('POST')
  const [path, setPath] = useState('')
  const [payload, setPayload] = useState('')
  const [result, setResult] = useState<RunResult | null>(null)
  const [running, setRunning] = useState(false)
  const payloadError = !isValidJson(payload)
  const isSuccess = result && result.response_status != null && result.response_status < 400

  const run = async () => {
    setRunning(true); setResult(null)
    try {
      const res = await integrationService.execute(integration.id, {
        method, path, payload: payload.trim() && !payloadError ? JSON.parse(payload) : {},
      }) as RunResult
      setResult(res)
    } catch (e) {
      setResult({ status: -10, response_status: null, response_body: null, duration_ms: 0, error_message: String(e) })
    } finally { setRunning(false) }
  }

  return (
    <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>Custom Request</span>
      </div>
      <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <select style={{ height: 32, padding: '0 10px', background: METHOD_BG[method] ?? 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 12, fontWeight: 700, fontFamily: 'JetBrains Mono, monospace', color: METHOD_COLOR[method] ?? 'inherit', width: 110, outline: 'none' }} value={method} onChange={e => setMethod(e.target.value)}>
            {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <input style={{ flex: 1, height: 32, padding: '0 10px', background: 'var(--bg-form)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace', outline: 'none' }} value={path} onChange={e => setPath(e.target.value)} placeholder="/path/to/resource" />
        </div>
        {['POST', 'PUT', 'PATCH'].includes(method) && (
          <textarea style={{ width: '100%', minHeight: 80, padding: '8px 10px', background: 'var(--bg-form)', border: `1px solid ${payloadError && payload.trim() ? 'var(--error)' : 'var(--border)'}`, borderRadius: 'var(--radius)', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', outline: 'none', resize: 'vertical', lineHeight: 1.5 }} value={payload} onChange={e => setPayload(e.target.value)} placeholder={'{\n  "key": "value"\n}'} />
        )}
        {result && (
          <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', overflow: 'hidden' }}>
            <div style={{ padding: '8px 12px', background: isSuccess ? 'rgba(34,197,94,0.06)' : 'var(--error-bg)', display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: isSuccess ? 'var(--success)' : 'var(--error)' }}>{result.response_status ?? 'Error'}</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{result.duration_ms}ms</span>
              {result.error_message && <span style={{ fontSize: 11, color: 'var(--error)' }}>{result.error_message}</span>}
            </div>
            {result.response_body != null && <pre style={{ margin: 0, padding: '10px 12px', fontSize: 11, fontFamily: 'JetBrains Mono, monospace', color: 'var(--text-secondary)', background: 'var(--bg-base)', maxHeight: 160, overflowY: 'auto', lineHeight: 1.55 }}>{JSON.stringify(result.response_body as object, null, 2)}</pre>}
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="btn btn-primary" style={{ height: 30, fontSize: 12, padding: '0 16px' }} disabled={running || payloadError} onClick={run}>
            {running ? 'Running…' : '▶ Run'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function IntegrationPlaygroundTab({ integration, app }: Props) {
  const runnableCaps = (app?.capabilities ?? []).filter(c => c.method)

  if (!app || runnableCaps.length === 0) {
    return (
      <div style={{ maxWidth: 600 }}>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
          No catalog match for this integration. Use the generic executor below.
        </div>
        <GenericExecutor integration={integration} />
      </div>
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: app.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>
          {app.initials}
        </div>
        <div>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{app.name} Playground</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>Click ▶ Run on any card to execute against this integration</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {runnableCaps.map((cap, i) => (
          <CapabilityCard key={i} cap={cap} integration={integration} />
        ))}
      </div>
    </div>
  )
}
