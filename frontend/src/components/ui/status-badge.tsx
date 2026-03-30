const STATUS_MAP: Record<string, { bg: string; color: string; label: string }> = {
  '1':   { bg: '#d1fae5', color: '#059669', label: 'Active' },
  '0':   { bg: '#fef3c7', color: '#D97706', label: 'Pending' },
  '-1':  { bg: '#f3f4f6', color: '#6B7280', label: 'Paused' },
  '-2':  { bg: '#fee2e2', color: '#DC2626', label: 'Error' },
  '10':  { bg: '#d1fae5', color: '#059669', label: 'Done' },
  '-10': { bg: '#fee2e2', color: '#DC2626', label: 'Failed' },
}

export function StatusBadge({ status }: { status: number }) {
  const s = STATUS_MAP[String(status)] ?? { bg: '#f3f4f6', color: '#6B7280', label: String(status) }
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px',
      borderRadius: 12, background: s.bg, color: s.color, fontSize: 12, fontWeight: 500,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.color }} />
      {s.label}
    </span>
  )
}
