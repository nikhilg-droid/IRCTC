import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  CircleGauge,
  Cpu,
  FlaskConical,
  GitBranch,
  KeyRound,
  Link2,
  Lock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Rocket,
  RotateCcw,
  Scale,
  ShieldCheck,
  Undo2,
  Waves,
  XCircle,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Line, LineChart, ResponsiveContainer, YAxis } from 'recharts'
import { AnimatedNumber, Badge, Button, Card, CardHeader, Empty, LiveDot, PageHeader, Segmented, Skeleton, Toggle, cx } from '../components/ui'
import { api, ApiError, staffKey } from '../lib/api'
import { useApp } from '../lib/app-state'
import { ago, moduleLabel } from '../lib/format'
import { usePoll } from '../lib/hooks'
import type { Dashboard, DriftReport } from '../lib/types'

type Section = 'overview' | 'quality' | 'drift' | 'lifecycle' | 'compliance'

// ── Staff key dialog ─────────────────────────────────────────────────────────
function KeyDialog({ open, onClose, devKeys }: { open: boolean; onClose: () => void; devKeys: boolean }) {
  const [k, setK] = useState(staffKey.get())
  const { toast } = useApp()
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[95] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div className="card w-full max-w-md p-6 dark:bg-[#0e1430]" initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }} onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Staff access key">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-xl bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                <KeyRound className="size-5" />
              </div>
              <div>
                <div className="font-bold">Staff access key</div>
                <div className="text-sm text-slate-500">Operator or admin key (X-API-Key)</div>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
              Reading the tower is open to everyone. Actions such as chaos tests, retraining and rollbacks need an <b>operator</b> key, and approving a promotion needs an <b>admin</b> key. The key is kept only in this browser tab.
            </p>
            {devKeys && (
              <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                This server is using development keys: <code className="font-mono">rb-dev-operator-key</code> and <code className="font-mono">rb-dev-admin-key</code>. Set <code>RB_OPERATOR_KEY</code> / <code>RB_ADMIN_KEY</code> before sharing it.
              </div>
            )}
            <input className="input mt-4 font-mono" type="password" placeholder="Paste key" value={k} onChange={(e) => setK(e.target.value)} autoFocus />
            <div className="mt-4 flex justify-end gap-2">
              {staffKey.get() && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    staffKey.set('')
                    setK('')
                    toast('Signed out of staff actions')
                    onClose()
                  }}
                >
                  Sign out
                </Button>
              )}
              <Button
                onClick={() => {
                  staffKey.set(k.trim())
                  toast('Key saved for this tab', { tone: 'success' })
                  onClose()
                }}
              >
                Save
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ── Small pieces ─────────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const R = 52
  const C = 2 * Math.PI * R
  const color = score >= 85 ? '#10b981' : score >= 65 ? '#f59e0b' : '#f43f5e'
  return (
    <div className="relative size-36 shrink-0">
      <svg viewBox="0 0 128 128" className="size-full -rotate-90">
        <circle cx="64" cy="64" r={R} fill="none" stroke="currentColor" className="text-slate-100 dark:text-white/5" strokeWidth="12" />
        <motion.circle cx="64" cy="64" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - score / 100) }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-4xl font-extrabold" style={{ color }}>
            <AnimatedNumber value={score} />
          </div>
          <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">governance</div>
        </div>
      </div>
    </div>
  )
}

function Spark({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return <div className="h-10" />
  return (
    <div className="h-10">
      <ResponsiveContainer>
        <LineChart data={data.map((v, i) => ({ i, v }))}>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function StatusPill({ status }: { status: string }) {
  const s = status.toUpperCase()
  const tone = s === 'HEALTHY' || s === 'PASS' || s === 'STABLE' || s === 'CLOSED' ? 'green' : s.includes('DEGRAD') || s === 'WARN' || s === 'WARNING' || s === 'HALF_OPEN' || s === 'INSUFFICIENT_DATA' ? 'amber' : 'red'
  return <Badge tone={tone}>{status.replaceAll('_', ' ').toLowerCase()}</Badge>
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function Tower() {
  const { toast } = useApp()
  const [live, setLive] = useState(true)
  const [section, setSection] = useState<Section>('overview')
  const [keyOpen, setKeyOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const dash = usePoll(api.dashboard, 5000, live)
  const incidents = usePoll(api.incidents, 8000, live)
  const health = usePoll(api.health, 30000)
  const history = useRef<Record<string, number[]>>({})
  const [, force] = useState(0)

  const d = dash.data
  useEffect(() => {
    if (!d) return
    for (const [id, m] of Object.entries(d.platform_health.modules)) {
      const h = (history.current[id] ??= [])
      h.push(m.p95_ms)
      if (h.length > 30) h.shift()
    }
    force((x) => x + 1)
  }, [d])

  const devKeys = Boolean((health.data?.security as { dev_keys_in_use?: boolean } | undefined)?.dev_keys_in_use)

  /** Run a staff action; asks for a key on 401/403. */
  const act = async (label: string, fn: () => Promise<unknown>, success?: string) => {
    if (!staffKey.get()) {
      setKeyOpen(true)
      return
    }
    setBusy(label)
    try {
      await fn()
      toast(success ?? `${label} done`, { tone: 'success' })
      dash.refresh()
      incidents.refresh()
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        toast('Key not accepted', { tone: 'error', body: e.message })
        setKeyOpen(true)
      } else toast(`${label} failed`, { tone: 'error', body: (e as Error).message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="AI governance"
        title="Control tower"
        subtitle="Agents that watch the AI: health, data quality, drift, live accuracy, fairness and hallucination for all seven services — with retraining, canaries, approvals and rollbacks."
        right={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm">
              <LiveDot on={live} tone={live ? 'green' : 'amber'} />
              <span className="text-slate-500">{dash.updatedAt ? `Updated ${ago(dash.updatedAt)}` : 'Connecting…'}</span>
            </div>
            <div className="w-36">
              <Toggle checked={live} onChange={setLive} label={live ? 'Live' : 'Paused'} />
            </div>
            <Button variant="secondary" size="sm" icon={staffKey.get() ? <ShieldCheck className="size-4 text-emerald-500" /> : <Lock className="size-4" />} onClick={() => setKeyOpen(true)}>
              {staffKey.get() ? 'Staff key set' : 'Staff sign-in'}
            </Button>
          </div>
        }
      />
      <KeyDialog open={keyOpen} onClose={() => setKeyOpen(false)} devKeys={devKeys} />

      {dash.error && !d && <div className="mb-4 rounded-xl bg-rose-50 p-3.5 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">{dash.error}</div>}

      {!d ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : (
        <>
          <Hero d={d} incidentsOpen={incidents.data?.length ?? d.rca_summary.open_incidents} />

          <NeedsAttention d={d} incidents={incidents.data ?? []} busy={busy} act={act} />

          <ChaosLab busy={busy} act={act} />

          <div className="sticky top-16 z-10 -mx-4 mt-8 mb-5 bg-slate-50/80 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 dark:bg-[#080c1c]/80">
            <Segmented
              value={section}
              onChange={setSection}
              options={[
                { value: 'overview', label: 'Service health' },
                { value: 'quality', label: 'Live quality' },
                { value: 'drift', label: 'Drift' },
                { value: 'lifecycle', label: 'Model lifecycle' },
                { value: 'compliance', label: 'Compliance & audit' },
              ]}
            />
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={section} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              {section === 'overview' && <HealthGrid d={d} history={history.current} />}
              {section === 'quality' && <Quality d={d} />}
              {section === 'drift' && <Drift live={live} />}
              {section === 'lifecycle' && <Lifecycle d={d} busy={busy} act={act} />}
              {section === 'compliance' && <Compliance />}
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  )
}

function Hero({ d, incidentsOpen }: { d: Dashboard; incidentsOpen: number }) {
  const h = d.platform_health
  const res = h.resources ?? {}
  return (
    <div className="grid gap-4 lg:grid-cols-[auto_1fr]">
      <Card className="flex items-center gap-5 p-5">
        <ScoreRing score={d.governance_score} />
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2">
            Platform <StatusPill status={h.platform_status} />
          </div>
          <div className="flex items-center gap-2">
            Supervisor {d.supervisor_running ? <Badge tone="green">running</Badge> : <Badge tone="red">stopped</Badge>}
          </div>
          <div className="text-slate-500">
            {d.cycles_completed} cycles · last {ago(d.last_cycle_at)}
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <MiniTile label="Requests" value={h.total_requests.toLocaleString('en-IN')} icon={<Activity className="size-4" />} />
        <MiniTile label="Error rate" value={`${h.overall_error_rate_pct.toFixed(2)}%`} icon={<AlertTriangle className="size-4" />} tone={h.overall_error_rate_pct > 2 ? 'red' : 'green'} />
        <MiniTile label="Open incidents" value={String(incidentsOpen)} icon={<BellRing className="size-4" />} tone={incidentsOpen ? 'amber' : 'green'} />
        <MiniTile label="Pending approvals" value={String(d.hitl_pending_count)} icon={<CheckCircle2 className="size-4" />} tone={d.hitl_pending_count ? 'amber' : undefined} />
        <MiniTile label="Drift events" value={String(d.drift_summary.recent_drift_events)} icon={<Waves className="size-4" />} tone={d.drift_summary.recent_drift_events ? 'amber' : undefined} />
        <MiniTile label="Fairness" value={d.bias_summary.is_fair ? 'Fair' : 'Flagged'} icon={<Scale className="size-4" />} tone={d.bias_summary.is_fair ? 'green' : 'red'} />
        <MiniTile label="LLM answers checked" value={String(d.hallucination_stats.total_evaluations)} icon={<ShieldCheck className="size-4" />} />
        <MiniTile label="Process CPU · RAM" value={`${Number(res.process_cpu_pct ?? 0).toFixed(0)}% · ${Number(res.process_memory_mb ?? 0).toFixed(0)}MB`} icon={<Cpu className="size-4" />} />
      </div>
    </div>
  )
}

function MiniTile({ label, value, icon, tone }: { label: string; value: string; icon: ReactNode; tone?: 'green' | 'amber' | 'red' }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
        {label}
        <span className={cx(tone === 'green' && 'text-emerald-500', tone === 'amber' && 'text-amber-500', tone === 'red' && 'text-rose-500', !tone && 'text-slate-400')}>{icon}</span>
      </div>
      <motion.div key={value} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="mt-1 truncate text-xl font-extrabold">
        {value}
      </motion.div>
    </Card>
  )
}

type Act = (label: string, fn: () => Promise<unknown>, success?: string) => Promise<void>

function NeedsAttention({ d, incidents, busy, act }: { d: Dashboard; incidents: import('../lib/types').Incident[]; busy: string | null; act: Act }) {
  const [openInc, setOpenInc] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const RANK: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
  const sorted = [...incidents].sort((a, b) => (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9) || b.last_seen.localeCompare(a.last_seen))
  const shown = showAll ? sorted : sorted.slice(0, 5)
  const empty = d.hitl_pending.length === 0 && incidents.length === 0
  return (
    <Card className="mt-5">
      <CardHeader title="Needs attention" subtitle="Approvals and incidents, highest priority first" icon={<BellRing className="size-4" />} right={empty ? <Badge tone="green">all clear</Badge> : <Badge tone="amber">{d.hitl_pending.length + incidents.length} items</Badge>} />
      <div className="space-y-3 p-5">
        {empty && <Empty icon={<CheckCircle2 className="size-6" />} title="Nothing needs you right now" body="Try the chaos lab below: shift the traffic or simulate concept drift, then run a governance cycle." />}
        <AnimatePresence initial={false}>
          {d.hitl_pending.map((r) => (
            <motion.div key={r.request_id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-500/25 dark:bg-violet-500/5">
              <Rocket className="size-5 text-violet-500" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">
                  {r.action_type.replaceAll('_', ' ')} · {moduleLabel(String(r.payload.model_id ?? ''))} {r.payload.version && <span className="font-mono text-sm">{String(r.payload.version)}</span>}
                </div>
                <div className="text-xs text-slate-500">
                  {r.request_id} · requested by {r.requested_by} · {ago(r.requested_at)}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" icon={<XCircle className="size-4" />} loading={busy === 'reject' + r.request_id} onClick={() => act('reject' + r.request_id, () => api.decide(r.request_id, false, 'Rejected in web console'), 'Request rejected')}>
                  Reject
                </Button>
                <Button size="sm" icon={<CheckCircle2 className="size-4" />} loading={busy === 'approve' + r.request_id} onClick={() => act('approve' + r.request_id, () => api.decide(r.request_id, true, 'Approved in web console'), 'Approved — model promoted')}>
                  Approve
                </Button>
              </div>
            </motion.div>
          ))}
          {shown.map((i) => (
            <motion.div key={i.incident_id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="rounded-xl border border-slate-200 dark:border-white/10">
              <div className="flex w-full flex-wrap items-center gap-3 p-4">
                <button className="flex min-w-0 flex-1 flex-wrap items-center gap-3 text-left" aria-expanded={openInc === i.incident_id} onClick={() => setOpenInc((o) => (o === i.incident_id ? null : i.incident_id))}>
                <Badge tone={i.priority === 'CRITICAL' || i.priority === 'HIGH' ? 'red' : 'amber'}>{i.priority}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">
                    {i.primary_event_type.replaceAll('_', ' ').toLowerCase()} · {moduleLabel(i.module_id)}
                  </div>
                  <div className="text-xs text-slate-500">
                    {i.incident_id} · seen {i.occurrences}× · last {ago(i.last_seen)}
                    {i.downstream_impact.length > 0 && <> · affects {i.downstream_impact.map(moduleLabel).join(', ')}</>}
                  </div>
                </div>
                </button>
                <Button size="sm" variant="secondary" loading={busy === 'resolve' + i.incident_id} onClick={() => act('resolve' + i.incident_id, () => api.resolveIncident(i.incident_id), 'Incident resolved')}>
                  Resolve
                </Button>
              </div>
              <AnimatePresence initial={false}>
                {openInc === i.incident_id && (
                  <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                    <div className="grid gap-4 border-t border-slate-100 p-4 text-sm md:grid-cols-3 dark:border-white/5">
                      <div>
                        <div className="label">Evidence</div>
                        <ul className="space-y-1 font-mono text-xs">
                          {i.evidence.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                        <div className="label mt-3">Likely causes</div>
                        <div className="flex flex-wrap gap-1">
                          {i.inferred_causes.map((c) => (
                            <Badge key={c}>{c.replaceAll('_', ' ').toLowerCase()}</Badge>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="label">5 whys</div>
                        <ol className="list-decimal space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                          {i.five_whys.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <div className="label">Playbook</div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">{i.remediation_playbook}</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </AnimatePresence>
        {sorted.length > 5 && (
          <button onClick={() => setShowAll((v) => !v)} className="w-full rounded-xl py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10">
            {showAll ? 'Show fewer' : `Show all ${sorted.length} incidents`}
          </button>
        )}
      </div>
    </Card>
  )
}

function ChaosLab({ busy, act }: { busy: string | null; act: Act }) {
  const steps: { id: string; label: string; desc: string; icon: typeof PlayCircle; run: () => Promise<unknown>; ok: string; tone?: 'danger' }[] = [
    { id: 'normal', label: 'Normal traffic', desc: '40 rounds of realistic requests', icon: PlayCircle, run: () => api.simulateTraffic(40, false), ok: 'Sent normal traffic' },
    { id: 'shifted', label: 'Shifted traffic', desc: 'Inputs move away from training data', icon: Waves, run: () => api.simulateTraffic(40, true), ok: 'Sent shifted traffic — watch drift', tone: 'danger' },
    { id: 'outcomes', label: 'Normal outcomes', desc: 'Report what really happened', icon: CheckCircle2, run: () => api.simulateOutcomes('normal'), ok: 'Outcomes reported' },
    { id: 'concept', label: 'Concept drift', desc: 'Reality changes; models go stale', icon: Zap, run: () => api.simulateOutcomes('concept_drift'), ok: 'Concept drift injected', tone: 'danger' },
    { id: 'cycle', label: 'Run governance cycle', desc: 'Supervisor acts on everything now', icon: RefreshCw, run: () => api.runCycle(), ok: 'Governance cycle complete' },
  ]
  return (
    <Card className="mt-5">
      <CardHeader title="Chaos lab" subtitle="Stress the platform and watch the agents respond (operator key)" icon={<FlaskConical className="size-4" />} />
      <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s, i) => (
          <motion.button
            key={s.id}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            disabled={busy !== null}
            onClick={() => act(s.id, s.run, s.ok)}
            className={cx(
              'relative rounded-2xl border p-4 text-left transition disabled:opacity-60',
              s.tone === 'danger' ? 'border-rose-200 hover:bg-rose-50 dark:border-rose-500/25 dark:hover:bg-rose-500/5' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/[0.03]',
            )}
          >
            <span className="absolute top-3 right-3 font-mono text-[10px] text-slate-400">{i + 1}</span>
            {busy === s.id ? <RefreshCw className="size-5 animate-spin text-brand-500" /> : <s.icon className={cx('size-5', s.tone === 'danger' ? 'text-rose-500' : 'text-brand-500')} />}
            <div className="mt-2 text-sm font-semibold">{s.label}</div>
            <div className="text-xs text-slate-500">{s.desc}</div>
          </motion.button>
        ))}
      </div>
    </Card>
  )
}

function HealthGrid({ d, history }: { d: Dashboard; history: Record<string, number[]> }) {
  const mods = Object.values(d.platform_health.modules)
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {mods.map((m) => {
          const bad = m.circuit_state !== 'CLOSED' || m.error_rate_pct > 5
          return (
            <Card key={m.module_id} className={cx('p-5', bad && 'ring-2 ring-rose-500/40')}>
              <div className="flex items-center justify-between">
                <div className="font-semibold">{moduleLabel(m.module_id)}</div>
                <StatusPill status={m.circuit_state} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div>
                  <div className="text-[11px] text-slate-500">p95</div>
                  <div className="font-bold">{m.p95_ms.toFixed(0)} ms</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">errors</div>
                  <div className={cx('font-bold', m.error_rate_pct > 2 && 'text-rose-500')}>{m.error_rate_pct.toFixed(1)}%</div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">requests</div>
                  <div className="font-bold">{m.total_requests}</div>
                </div>
              </div>
              <Spark data={history[m.module_id] ?? []} color={bad ? '#f43f5e' : '#3b6cf6'} />
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>p95 latency, live</span>
                <span>uptime {m.uptime_pct.toFixed(1)}% · SLA breaches {m.sla_breaches_total}</span>
              </div>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader title="Live telemetry" subtitle="Most recent governed requests" icon={<Activity className="size-4" />} />
        <div className="scrollbar-thin max-h-96 overflow-auto px-5 pb-5">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white text-[11px] tracking-wide text-slate-500 uppercase dark:bg-[#0c1129]">
              <tr>
                <th className="py-2 pr-3 font-semibold">Time</th>
                <th className="py-2 pr-3 font-semibold">Service</th>
                <th className="py-2 pr-3 font-semibold">Event</th>
                <th className="py-2 pr-3 font-semibold">Latency</th>
                <th className="py-2 pr-3 font-semibold">Flags</th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {d.recent_telemetry.map((t) => (
                  <motion.tr key={t.event_id} layout initial={{ opacity: 0, backgroundColor: 'rgba(59,108,246,0.12)' }} animate={{ opacity: 1, backgroundColor: 'rgba(59,108,246,0)' }} transition={{ duration: 1.2 }} className="border-t border-slate-100 dark:border-white/5">
                    <td className="py-2 pr-3 font-mono text-xs text-slate-500">{new Date(t.timestamp).toLocaleTimeString()}</td>
                    <td className="py-2 pr-3">{moduleLabel(t.module)}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={t.severity === 'INFO' ? 'slate' : t.severity === 'WARNING' ? 'amber' : 'red'}>{t.event_type.toLowerCase()}</Badge>
                    </td>
                    <td className="py-2 pr-3 font-mono text-xs">{t.latency_ms.toFixed(0)} ms</td>
                    <td className="py-2 pr-3">
                      <span className="flex gap-1">
                        {t.drift_flag && <Badge tone="amber">drift</Badge>}
                        {t.bias_flag && <Badge tone="red">bias</Badge>}
                        {t.hallucination_flag && <Badge tone="red">halluc.</Badge>}
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

function Quality({ d }: { d: Dashboard }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {d.performance.map((p) => {
        const cur = p.metrics[p.primary_metric]
        const base = p.baseline
        const delta = cur != null && base ? (cur - base) / Math.abs(base) : null
        const worse = delta != null && (p.higher_is_better ? delta < 0 : delta > 0)
        return (
          <Card key={p.module_id} className={cx('p-5', p.degraded && 'ring-2 ring-rose-500/40')}>
            <div className="flex items-center justify-between">
              <div className="font-semibold">{moduleLabel(p.module_id)}</div>
              {p.degraded ? <Badge tone="red">degraded</Badge> : p.n_outcomes ? <Badge tone="green">ok</Badge> : <Badge>waiting</Badge>}
            </div>
            <div className="mt-1 text-xs text-slate-500">{p.outcome}</div>
            <div className="mt-4 flex items-end gap-3">
              <div>
                <div className="text-[11px] tracking-wide text-slate-500 uppercase">{p.primary_metric}</div>
                <div className="text-3xl font-extrabold">{cur == null ? '—' : cur < 2 ? cur.toFixed(3) : cur.toFixed(1)}</div>
              </div>
              {delta != null && (
                <Badge tone={worse ? 'red' : 'green'} className="mb-1.5">
                  {delta > 0 ? '+' : ''}
                  {(delta * 100).toFixed(0)}% vs baseline
                </Badge>
              )}
            </div>
            <div className="mt-1 text-xs text-slate-500">baseline {base == null ? '—' : base < 2 ? base.toFixed(3) : base.toFixed(1)} · {p.n_outcomes} outcomes · {p.awaiting_outcome} awaiting</div>
            <div className="mt-3 text-xs text-slate-600 dark:text-slate-400">{p.status_reason}</div>
          </Card>
        )
      })}
    </div>
  )
}

function Drift({ live }: { live: boolean }) {
  const { data } = usePoll(api.drift, 10000, live)
  if (!data) return <Skeleton className="h-64" />
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {data.map((m: DriftReport) => (
        <Card key={m.model_id} className={cx('p-5', m.overall_drift_detected && 'ring-2 ring-amber-500/50')}>
          <div className="flex items-center justify-between">
            <div className="font-semibold">{moduleLabel(m.model_id)}</div>
            <StatusPill status={m.status} />
          </div>
          <table className="mt-3 w-full text-sm">
            <thead className="text-[11px] tracking-wide text-slate-500 uppercase">
              <tr>
                <th className="py-1 text-left font-semibold">Feature</th>
                <th className="py-1 text-right font-semibold">KS</th>
                <th className="py-1 text-right font-semibold">p</th>
                <th className="py-1 text-right font-semibold">PSI</th>
                <th className="py-1 text-right font-semibold">Shift</th>
              </tr>
            </thead>
            <tbody>
              {m.feature_drift.map((f) => (
                <tr key={f.feature} className="border-t border-slate-100 dark:border-white/5">
                  <td className="py-1.5">
                    <span className={cx('mr-1.5 inline-block size-2 rounded-full', f.drift_detected ? 'bg-rose-500' : f.status === 'INSUFFICIENT_DATA' ? 'bg-slate-300' : 'bg-emerald-500')} />
                    {f.feature}
                  </td>
                  <td className="py-1.5 text-right font-mono text-xs">{f.ks_statistic?.toFixed(3) ?? '—'}</td>
                  <td className="py-1.5 text-right font-mono text-xs">{f.ks_pvalue != null ? f.ks_pvalue.toExponential(1) : '—'}</td>
                  <td className="py-1.5 text-right font-mono text-xs">{f.psi?.toFixed(3) ?? '—'}</td>
                  <td className="py-1.5 text-right font-mono text-xs">{f.mean_shift_pct != null ? `${f.mean_shift_pct > 0 ? '+' : ''}${f.mean_shift_pct.toFixed(0)}%` : f.status === 'INSUFFICIENT_DATA' ? `n=${f.n_samples}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ))}
    </div>
  )
}

function Lifecycle({ d, busy, act }: { d: Dashboard; busy: string | null; act: Act }) {
  const lc = d.lifecycle
  const { data: actions } = usePoll(api.actions, 8000)
  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardHeader title="Models in production" subtitle="Champion, challenger and canary traffic" icon={<GitBranch className="size-4" />} />
        <div className="divide-y divide-slate-100 px-5 pb-3 dark:divide-white/5">
          {Object.entries(lc.production_versions).map(([id, v]) => {
            const ch = lc.challenger_versions[id]
            const canary = lc.canary[id]
            const training = lc.retraining_in_progress.includes(id)
            return (
              <div key={id} className="flex flex-wrap items-center gap-3 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{moduleLabel(id)}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <Badge tone="green">champion {v}</Badge>
                    {ch && <Badge tone="violet">challenger {ch}</Badge>}
                    {canary && <Badge tone="saffron">canary {canary.traffic_pct}%</Badge>}
                    {training && (
                      <Badge tone="blue">
                        <RefreshCw className="size-3 animate-spin" /> retraining
                      </Badge>
                    )}
                  </div>
                  {canary && (
                    <div className="mt-2 flex h-2 w-48 overflow-hidden rounded-full">
                      <div className="bg-emerald-500" style={{ width: `${100 - canary.traffic_pct}%` }} />
                      <motion.div className="bg-saffron-500" initial={{ width: 0 }} animate={{ width: `${canary.traffic_pct}%` }} />
                    </div>
                  )}
                </div>
                <div className="flex gap-1.5">
                  {ch && (
                    <>
                      <Button size="sm" variant="secondary" icon={<PauseCircle className="size-3.5" />} loading={busy === 'stop' + id} onClick={() => act('stop' + id, () => api.stopCanary(id), 'Canary stopped')}>
                        Stop canary
                      </Button>
                      <Button size="sm" icon={<Rocket className="size-3.5" />} loading={busy === 'promote' + id} onClick={() => act('promote' + id, () => api.promote(id), 'Promotion requested — needs admin approval')}>
                        Promote
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" icon={<RotateCcw className="size-3.5" />} loading={busy === 'retrain' + id} disabled={training} onClick={() => act('retrain' + id, () => api.retrain(id), 'Retraining started')} title="Train a challenger">
                    Retrain
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Undo2 className="size-3.5" />} loading={busy === 'rollback' + id} onClick={() => act('rollback' + id, () => api.rollback(id), 'Rolled back')} title="Roll back to the previous version">
                    Rollback
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      <Card>
        <CardHeader title="Agent action log" subtitle="What the supervisor and staff did" icon={<CircleGauge className="size-4" />} />
        <div className="scrollbar-thin max-h-[560px] overflow-y-auto px-5 pb-5">
          {!actions ? (
            <Skeleton className="h-40" />
          ) : actions.length === 0 ? (
            <Empty icon={<CircleGauge className="size-6" />} title="No actions yet" />
          ) : (
            <ol className="relative space-y-4 border-l border-slate-200 pl-5 dark:border-white/10">
              {actions.map((a, i) => {
                const p = (a.payload ?? {}) as Record<string, unknown>
                return (
                  <li key={i} className="text-sm">
                    <span className={cx('absolute -left-[5px] mt-1.5 size-2.5 rounded-full', String(a.executor).includes('auto') ? 'bg-violet-500' : 'bg-brand-500')} />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold">{String(a.action_type).replaceAll('_', ' ').toLowerCase()}</span>
                      {a.module_id != null && <Badge>{moduleLabel(String(a.module_id))}</Badge>}
                    </div>
                    <div className="text-xs text-slate-500">
                      {String(a.executor)} · {ago(String(a.timestamp))}
                      {a.trigger != null && <> · trigger {String(a.trigger).toLowerCase()}</>}
                    </div>
                    {(p.evidence != null || p.note != null) && <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{String(p.evidence ?? p.note)}</div>}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </Card>
    </div>
  )
}

function Compliance() {
  const { data } = usePoll(api.compliance, 15000)
  const verify = usePoll(api.auditVerify, 15000)
  const log = usePoll(api.auditLog, 10000)
  const v = verify.data as { intact?: boolean; entries_checked?: number } | null
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <Card>
        <CardHeader
          title="Live compliance checks"
          subtitle="Ethical-AI and regulatory controls, each with evidence"
          icon={<ShieldCheck className="size-4" />}
          right={
            data && (
              <div className="flex gap-1">
                <Badge tone="green">{data.summary.PASS} pass</Badge>
                {data.summary.WARN > 0 && <Badge tone="amber">{data.summary.WARN} warn</Badge>}
                {data.summary.FAIL > 0 && <Badge tone="red">{data.summary.FAIL} fail</Badge>}
              </div>
            )
          }
        />
        <div className="space-y-2 p-5">
          {!data && <Skeleton className="h-64" />}
          {data?.checks.map((c) => (
            <details key={c.id} className="group rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-white/10">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 text-sm">
                {c.status === 'PASS' ? <CheckCircle2 className="size-4 shrink-0 text-emerald-500" /> : c.status === 'WARN' ? <AlertTriangle className="size-4 shrink-0 text-amber-500" /> : <XCircle className="size-4 shrink-0 text-rose-500" />}
                <span className="flex-1">{c.check}</span>
                <Badge>{c.principle}</Badge>
              </summary>
              <div className="mt-2 pl-6 font-mono text-xs break-all text-slate-500">{c.evidence}</div>
            </details>
          ))}
        </div>
      </Card>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className={cx('grid size-11 place-items-center rounded-xl', v?.intact ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15' : 'bg-rose-100 text-rose-600 dark:bg-rose-500/15')}>
              <Link2 className="size-5" />
            </div>
            <div>
              <div className="font-semibold">Audit hash chain {v ? (v.intact ? `intact · ${v.entries_checked} entries verified` : "BROKEN") : '…'}</div>
              <div className="text-xs text-slate-500">Every prediction, decision and action is chained with SHA-256 — any edit breaks the chain.</div>
            </div>
          </div>
          {log.data && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {Object.entries(log.data.counts).map(([k, n]) => (
                <Badge key={k} tone="slate">
                  {k} · {n}
                </Badge>
              ))}
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Audit trail" subtitle="Newest first · personal data masked" icon={<Lock className="size-4" />} />
          <div className="scrollbar-thin max-h-[440px] space-y-2 overflow-y-auto px-5 pb-5">
            {log.data?.entries.map((e) => (
              <div key={String(e.id)} className="rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-white/[0.03]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    #{String(e.id)} {String(e.kind)}
                  </span>
                  <span className="text-slate-400">{ago(String(e.ts))}</span>
                </div>
                <div className="mt-0.5 flex justify-between gap-2 text-slate-500">
                  <span className="truncate">
                    {e.module ? moduleLabel(String(e.module)) : '—'} · {String(e.ref ?? '')}
                  </span>
                  <span className="font-mono text-slate-400">{String(e.hash).slice(0, 10)}…</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
