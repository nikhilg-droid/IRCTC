// Thin, typed client for the FastAPI backend. All calls go to same-origin /api (proxied by Vite in dev).

import type {
  BookingPayload,
  ComplianceReport,
  Dashboard,
  DelayResponse,
  DriftReport,
  FareResponse,
  FraudResponse,
  Incident,
  PlanResponse,
  RecommendResponse,
  Station,
  SupportResponse,
  TicketResponse,
  TrainLite,
  TrainRoute,
} from './types'

const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''
const V1 = `${BASE}/api/v1`

export class ApiError extends Error {
  status: number
  detail: unknown
  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

// Operator / admin key for governance actions. Kept in sessionStorage only (cleared when the tab closes).
export const staffKey = {
  get: () => sessionStorage.getItem('rb-staff-key') ?? '',
  set: (k: string) => (k ? sessionStorage.setItem('rb-staff-key', k) : sessionStorage.removeItem('rb-staff-key')),
}

function messageFrom(status: number, body: unknown): string {
  if (body && typeof body === 'object' && 'detail' in body) {
    const d = (body as { detail: unknown }).detail
    if (typeof d === 'string') return d
    if (Array.isArray(d) && d.length) {
      const first = d[0] as { msg?: string; loc?: unknown[] }
      const where = Array.isArray(first.loc) ? first.loc.slice(1).join('.') : ''
      return `${where ? where + ': ' : ''}${first.msg ?? 'Invalid input'}`
    }
  }
  if (status === 429) return 'Too many requests — please wait a few seconds.'
  if (status === 503) return 'This service is paused by its circuit breaker. Try again shortly.'
  if (status >= 500) return 'The server had a problem answering. Is the backend running on port 8000?'
  return `Request failed (${status})`
}

async function request<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (init.auth) {
    const k = staffKey.get()
    if (k) headers['X-API-Key'] = k
    headers['X-Actor'] = 'web-console'
  }
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } })
  } catch {
    throw new ApiError(0, 'Cannot reach the Railway Buddy API. Start it with: uvicorn backend.main:app --port 8000')
  }
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!res.ok) throw new ApiError(res.status, messageFrom(res.status, body), body)
  return body as T
}

const post = <T>(path: string, data: unknown, auth = false) =>
  request<T>(`${V1}${path}`, { method: 'POST', body: JSON.stringify(data), auth })
const get = <T>(path: string) => request<T>(`${V1}${path}`)

export const api = {
  health: () => request<Record<string, unknown>>(`${BASE}/api/health`),

  // lookups
  stations: (q: string, limit = 8) => get<Station[]>(`/meta/stations?q=${encodeURIComponent(q)}&limit=${limit}`),
  trains: (q: string, limit = 8) => get<TrainLite[]>(`/meta/trains?q=${encodeURIComponent(q)}&limit=${limit}`),
  route: (n: string) => get<TrainRoute>(`/meta/trains/${encodeURIComponent(n)}/route`),
  stationMap: () => get<{ fields: string[]; rows: [string, number, number, number][] }>(`/meta/stations/map`),

  // passenger services
  ticket: (b: Record<string, unknown>) => post<TicketResponse>('/predict/ticket', b),
  recommend: (b: Record<string, unknown>) => post<RecommendResponse>('/recommend/trains', b),
  delay: (b: Record<string, unknown>) => post<DelayResponse>('/predict/delay', b),
  fare: (b: Record<string, unknown>) => post<FareResponse>('/predict/fare', b),
  support: (b: Record<string, unknown>) => post<SupportResponse>('/support/query', b),
  fraud: (b: Record<string, unknown>) => post<FraudResponse>('/security/score', b),
  fraudAlerts: () => get<Record<string, unknown>[]>('/security/alerts?n=20'),
  plan: (b: Record<string, unknown>) => post<PlanResponse>('/agent/plan', b),
  confirm: (b: Record<string, unknown>) => post<BookingPayload>('/agent/confirm', b),
  reject: (b: Record<string, unknown>) => post<Record<string, string>>('/agent/reject', b),

  // feedback loop
  outcome: (audit_id: string, actual: unknown) => post<Record<string, unknown>>('/governance/outcomes', { audit_id, actual }),

  // governance (read)
  dashboard: () => get<Dashboard>('/governance/supervisor/dashboard'),
  incidents: () => get<Incident[]>('/governance/incidents/open'),
  incidentHistory: () => get<Incident[]>('/governance/incidents/history/all'),
  drift: () => get<DriftReport[]>('/governance/drift/all'),
  compliance: () => get<ComplianceReport>('/governance/compliance'),
  actions: () => get<Record<string, unknown>[]>('/governance/supervisor/actions?n=40'),
  auditVerify: () => get<Record<string, unknown>>('/governance/audit/verify'),
  auditLog: () => get<{ counts: Record<string, number>; entries: Record<string, unknown>[] }>('/governance/audit/log?limit=30'),
  llm: () => get<Record<string, unknown>>('/governance/llm'),
  agentMetrics: () => get<Record<string, unknown>>('/agent/metrics'),

  // governance (operator / admin)
  simulateTraffic: (rounds: number, shifted: boolean) => post('/governance/traffic/simulate', { rounds, shifted }, true),
  simulateOutcomes: (mode: 'normal' | 'concept_drift') => post('/governance/outcomes/simulate', { mode }, true),
  runCycle: () => post<{ governance_score: number }>('/governance/supervisor/cycle', {}, true),
  chaos: (module_id: string, chaos_type: string) => post('/governance/supervisor/chaos', { module_id, chaos_type }, true),
  retrain: (model_id: string) => post<Record<string, unknown>>('/governance/lifecycle/retrain', { model_id }, true),
  promote: (model_id: string) => post<Record<string, unknown>>('/governance/lifecycle/promote', { model_id }, true),
  stopCanary: (model_id: string) => post<Record<string, unknown>>('/governance/lifecycle/canary/stop', { model_id }, true),
  rollback: (model_id: string) => post('/governance/supervisor/rollback', { model_id, reason: 'web console' }, true),
  decide: (request_id: string, approved: boolean, note = '') =>
    post('/governance/supervisor/hitl/decide', { request_id, approved, note }, true),
  resolveIncident: (id: string) => post(`/governance/incidents/${encodeURIComponent(id)}/resolve`, {}, true),
  reset: () => post('/governance/supervisor/reset', {}, true),
}
