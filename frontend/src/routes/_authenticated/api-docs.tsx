import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'

export const Route = createFileRoute('/_authenticated/api-docs')({
  component: ApiDocsPage,
})

const BASE_URL = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com'
const API_BASE = `${BASE_URL}/api/v1/public`

// ── Code example helpers ───────────────────────────────────────────────────

const EXAMPLES = {
  curl: (integrationId: string) => `curl -X POST \\
  ${API_BASE}/integrations/${integrationId}/execute \\
  -H "Content-Type: application/json" \\
  -H "X-Registration-Token: YOUR_TOKEN" \\
  -d '{
    "method": "POST",
    "url": "https://api.example.com/endpoint",
    "headers": { "Accept": "application/json" },
    "body": { "key": "value" }
  }'`,

  javascript: (integrationId: string) => `const response = await fetch(
  '${API_BASE}/integrations/${integrationId}/execute',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Registration-Token': process.env.IH_REGISTRATION_TOKEN,
    },
    body: JSON.stringify({
      method: 'POST',
      url: 'https://api.example.com/endpoint',
      headers: { Accept: 'application/json' },
      body: { key: 'value' },
    }),
  }
)
const result = await response.json()
console.log(result.status, result.response_body)`,

  python: (integrationId: string) => `import os, requests

response = requests.post(
    f'${API_BASE}/integrations/${integrationId}/execute',
    headers={
        'X-Registration-Token': os.environ['IH_REGISTRATION_TOKEN'],
    },
    json={
        'method': 'POST',
        'url': 'https://api.example.com/endpoint',
        'headers': {'Accept': 'application/json'},
        'body': {'key': 'value'},
    },
)
result = response.json()
print(result['status'], result['response_body'])`,
}

const ERROR_CODES = [
  { code: '401 Unauthorized', desc: 'Missing or invalid X-Registration-Token header.' },
  { code: '404 Not Found',    desc: 'Integration ID does not exist or is not accessible via this token.' },
  { code: '422 Unprocessable', desc: 'Request body is malformed or missing required fields.' },
  { code: '500 Internal',     desc: 'Execution failed — check error_message in response body.' },
]

// ── Components ─────────────────────────────────────────────────────────────

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false)
  function copy() {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div style={{ position: 'relative', borderRadius: 'var(--radius)', overflow: 'hidden', border: '1px solid var(--border)' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '6px 12px', background: 'var(--bg-base)', borderBottom: '1px solid var(--border)',
      }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{lang}</span>
        <button onClick={copy} style={{
          fontSize: 11, color: copied ? '#16a34a' : 'var(--text-muted)',
          background: 'none', border: 'none', cursor: 'pointer', padding: '2px 6px',
        }}>
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <pre style={{
        margin: 0, padding: '14px 16px', fontSize: 12, lineHeight: 1.6,
        overflowX: 'auto', background: 'var(--bg-base)', color: 'var(--text-primary)',
        fontFamily: 'monospace',
      }}>{code}</pre>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} style={{ marginBottom: 48 }}>
      <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 16, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
        {title}
      </div>
      {children}
    </section>
  )
}

function Field({ name, type, required, desc }: { name: string; type: string; required?: boolean; desc: string }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '140px 80px 1fr', gap: 12, padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 13, alignItems: 'start' }}>
      <code style={{ fontFamily: 'monospace', color: 'var(--accent)', fontSize: 12 }}>{name}</code>
      <div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{type}</span>
        {required && <span style={{ marginLeft: 4, fontSize: 10, color: '#dc2626', fontWeight: 600 }}>required</span>}
      </div>
      <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function ApiDocsPage() {
  const [exampleId, setExampleId] = useState('INTEGRATION_ID')
  const [lang, setLang] = useState<keyof typeof EXAMPLES>('curl')

  const NAV = [
    { id: 'overview',        label: 'Overview' },
    { id: 'authentication',  label: 'Authentication' },
    { id: 'execute',         label: 'Execute endpoint' },
    { id: 'request-body',    label: 'Request body' },
    { id: 'response-body',   label: 'Response body' },
    { id: 'examples',        label: 'Code examples' },
    { id: 'errors',          label: 'Error codes' },
    { id: 'quickstart',      label: 'Quickstart' },
  ]

  return (
    <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
      {/* Sidebar nav */}
      <nav style={{
        width: 200, flexShrink: 0, padding: '24px 0',
        borderRight: '1px solid var(--border)', overflowY: 'auto',
      }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '0 20px 12px' }}>
          API Reference
        </div>
        {NAV.map(({ id, label }) => (
          <a key={id} href={`#${id}`} style={{
            display: 'block', padding: '6px 20px', fontSize: 13,
            color: 'var(--text-secondary)', textDecoration: 'none',
          }}
          onMouseEnter={e => (e.currentTarget.style.color = 'var(--accent)')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-secondary)')}
          >
            {label}
          </a>
        ))}
      </nav>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '32px 48px', maxWidth: 820 }}>

        <Section id="overview" title="Overview">
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, margin: 0 }}>
            IntegrationHub exposes a <strong>public execute API</strong> that lets external applications
            trigger integrations without requiring user authentication. Access is scoped to a single
            integration via a <em>registration token</em> — a long-lived secret tied to your app.
          </p>
          <div style={{ marginTop: 16, padding: '12px 16px', background: 'var(--accent-bg)', borderRadius: 'var(--radius)', border: '1px solid rgba(99,102,241,0.2)', fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>Base URL:</strong>{' '}
            <code style={{ fontFamily: 'monospace', color: 'var(--accent)' }}>{API_BASE}</code>
          </div>
        </Section>

        <Section id="authentication" title="Authentication">
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, marginBottom: 16 }}>
            Pass your registration token in the <code style={{ fontFamily: 'monospace', background: 'var(--bg-base)', padding: '1px 4px', borderRadius: 3 }}>X-Registration-Token</code> request header.
            Tokens are scoped to one integration and can be revoked at any time from the Registrations page.
          </p>
          <CodeBlock lang="http" code={`POST /api/v1/public/integrations/{integration_id}/execute HTTP/1.1
Host: ${BASE_URL.replace(/^https?:\/\//, '')}
Content-Type: application/json
X-Registration-Token: ih_xxxxxxxxxxxxxxxxxxxxxxxxxxxx`} />
          <div style={{ marginTop: 12, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
            Get a token by navigating to <strong>Integrations → [integration] → Registered tab → New Registration</strong>.
            The token is shown once — store it in an environment variable immediately.
          </div>
        </Section>

        <Section id="execute" title="Execute endpoint">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <span style={{ background: 'rgba(34,197,94,0.12)', color: '#16a34a', fontWeight: 700, fontSize: 12, padding: '3px 8px', borderRadius: 4, fontFamily: 'monospace' }}>POST</span>
            <code style={{ fontFamily: 'monospace', fontSize: 13 }}>/api/v1/public/integrations/{'{integration_id}'}/execute</code>
          </div>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.7, margin: '0 0 12px' }}>
            Executes the integration on behalf of the external app. The response includes the upstream
            HTTP response plus execution metadata.
          </p>
          <div style={{ fontSize: 13 }}>
            <Field name="integration_id" type="UUID" required desc="ID of the integration to execute — visible in the integration detail URL." />
          </div>
        </Section>

        <Section id="request-body" title="Request body">
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>All fields sent as JSON.</p>
          <Field name="method"  type="string" required desc='HTTP method to forward: "GET", "POST", "PUT", "PATCH", "DELETE".' />
          <Field name="url"     type="string" required desc="Destination URL. Must be absolute (https://...)." />
          <Field name="headers" type="object" desc="Key-value pairs merged into the outgoing request headers." />
          <Field name="body"    type="any"    desc="Request body forwarded as-is. Use an object for JSON payloads." />
          <Field name="params"  type="object" desc="Query string parameters appended to the URL." />
        </Section>

        <Section id="response-body" title="Response body">
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>Always returns HTTP 200 (or 4xx on auth/validation failure). Execution outcome is in the body.</p>
          <Field name="status"           type="int"    desc="1 = success, -2 = error. Maps to integration status constants." />
          <Field name="response_status"  type="int"    desc="HTTP status code returned by the upstream API." />
          <Field name="response_headers" type="object" desc="Response headers from the upstream API." />
          <Field name="response_body"    type="any"    desc="Parsed response body from the upstream API." />
          <Field name="duration_ms"      type="int"    desc="Total round-trip time in milliseconds." />
          <Field name="error_message"    type="string" desc="Human-readable error if status = -2, otherwise null." />
        </Section>

        <Section id="examples" title="Code examples">
          {/* Integration ID input */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <label style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Integration ID:</label>
            <input
              value={exampleId}
              onChange={e => setExampleId(e.target.value || 'INTEGRATION_ID')}
              placeholder="Paste your integration ID"
              style={{ flex: 1, maxWidth: 320, height: 30, fontSize: 12, padding: '0 8px', fontFamily: 'monospace' }}
            />
          </div>

          {/* Language tabs */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 12 }}>
            {(Object.keys(EXAMPLES) as (keyof typeof EXAMPLES)[]).map(l => (
              <button key={l} onClick={() => setLang(l)} style={{
                padding: '4px 12px', fontSize: 12, fontWeight: 600, borderRadius: 'var(--radius)',
                border: '1px solid var(--border)', cursor: 'pointer',
                background: lang === l ? 'var(--accent)' : 'var(--bg-surface)',
                color: lang === l ? '#fff' : 'var(--text-secondary)',
              }}>
                {l}
              </button>
            ))}
          </div>

          <CodeBlock lang={lang} code={EXAMPLES[lang](exampleId)} />
        </Section>

        <Section id="errors" title="Error codes">
          {ERROR_CODES.map(({ code, desc }) => (
            <div key={code} style={{
              display: 'grid', gridTemplateColumns: '200px 1fr',
              gap: 16, padding: '10px 0', borderBottom: '1px solid var(--border)',
              fontSize: 13, alignItems: 'start',
            }}>
              <code style={{ fontFamily: 'monospace', color: '#dc2626', fontSize: 12 }}>{code}</code>
              <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
            </div>
          ))}
        </Section>

        <Section id="quickstart" title="Quickstart">
          <ol style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.9, paddingLeft: 20, margin: 0 }}>
            <li>Go to <strong>Integrations</strong> and open the integration you want to expose.</li>
            <li>Click the <strong>Registered</strong> tab → <strong>New Registration</strong>.</li>
            <li>Fill in your app name (and optional URL/description). Click <strong>Create</strong>.</li>
            <li>Copy the token shown — it's displayed only once. Store it as <code style={{ fontFamily: 'monospace', background: 'var(--bg-base)', padding: '1px 4px', borderRadius: 3 }}>IH_REGISTRATION_TOKEN</code>.</li>
            <li>Copy the Integration ID from the URL bar (e.g. <code style={{ fontFamily: 'monospace', fontSize: 12 }}>/integrations/abc-123</code>).</li>
            <li>Call the execute endpoint with your token — see the code examples above.</li>
            <li>Monitor calls on the <strong>Registrations</strong> page → click any row to view execution logs.</li>
          </ol>
        </Section>

      </div>
    </div>
  )
}
