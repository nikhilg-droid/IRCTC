export const inr = (n: number | null | undefined, digits = 0) =>
  n == null || Number.isNaN(n)
    ? '—'
    : '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: digits, minimumFractionDigits: digits })

export const pct = (p: number | null | undefined, digits = 0) =>
  p == null || Number.isNaN(p) ? '—' : `${(p * 100).toFixed(digits)}%`

export const mins = (m: number | null | undefined) => {
  if (m == null || Number.isNaN(m)) return '—'
  const r = Math.round(m)
  if (Math.abs(r) < 60) return `${r} min`
  const h = Math.floor(Math.abs(r) / 60)
  const mm = Math.abs(r) % 60
  return `${r < 0 ? '-' : ''}${h} h ${mm ? mm + ' min' : ''}`.trim()
}

export const hours = (h: number) => {
  const H = Math.floor(h)
  const M = Math.round((h - H) * 60)
  return `${H}h ${M.toString().padStart(2, '0')}m`
}

export const isoDate = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}

export const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

export const prettyDate = (s: string | null | undefined, withTime = false) => {
  if (!s) return '—'
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  })
}

export const ago = (s: string | number | null | undefined) => {
  if (!s) return '—'
  const t = typeof s === 'number' ? s : new Date(s).getTime()
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000))
  if (sec < 5) return 'just now'
  if (sec < 60) return `${sec}s ago`
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  if (sec < 86400) return `${Math.floor(sec / 3600)}h ago`
  return `${Math.floor(sec / 86400)}d ago`
}

export const MODULE_LABEL: Record<string, string> = {
  m1_ticket_predictor: 'Ticket confirmation',
  m2_train_recommender: 'Train recommender',
  m3_delay_predictor: 'Delay forecast',
  m4_travel_planner: 'AI travel planner',
  m5_fare_predictor: 'Fare forecast',
  m6_support_assistant: 'Support assistant',
  m7_fraud_detector: 'Fraud & bot shield',
}

export const moduleLabel = (id: string) => MODULE_LABEL[id] ?? id
