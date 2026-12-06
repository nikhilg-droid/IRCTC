import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeftRight,
  BadgeIndianRupee,
  Briefcase,
  ChevronDown,
  Clock4,
  GraduationCap,
  HeartHandshake,
  Repeat,
  Search,
  Sparkles,
  Ticket,
  TrainFront,
  Users,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { OutcomeReporter, GovReceipt } from '../components/Explain'
import { IndiaMap } from '../components/IndiaMap'
import { StationPicker } from '../components/Pickers'
import { Badge, Button, Card, Empty, ErrorBox, Meter, PageHeader, Segmented, Skeleton, Slider, cx } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { addDays, hours, inr, isoDate, pct } from '../lib/format'
import { useDebounced, useLive } from '../lib/hooks'
import type { Recommendation, Station } from '../lib/types'

const PERSONAS = [
  { value: 'budget', label: 'Budget', icon: Wallet },
  { value: 'premium', label: 'Premium', icon: Sparkles },
  { value: 'business', label: 'Business', icon: Briefcase },
  { value: 'family', label: 'Family', icon: Users },
  { value: 'senior', label: 'Senior', icon: HeartHandshake },
  { value: 'student', label: 'Student', icon: GraduationCap },
]
const CLASSES = ['Any', 'SL', '3A', '2A', '1A', 'CC']
const FACTOR_LABEL: Record<string, string> = {
  price: 'Price',
  punctuality: 'Punctuality',
  availability: 'Seat availability',
  duration: 'Journey time',
  comfort: 'Comfort',
}

type Sort = 'best' | 'cheapest' | 'fastest' | 'punctual'

function TrainCard({ r, idx, date }: { r: Recommendation; idx: number; date: string }) {
  const [open, setOpen] = useState(idx === 0)
  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: idx * 0.04 }}>
      <Card className={cx('overflow-hidden transition', open && 'ring-2 ring-brand-500/20')}>
        <button onClick={() => setOpen((o) => !o)} className="w-full p-4 text-left sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-brand-600 text-xs font-bold text-white">{idx + 1}</span>
            <span className="font-mono text-sm font-bold text-brand-700 dark:text-brand-300">{r.train_number}</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{r.train_name}</span>
            {r.tags.slice(0, 3).map((t) => (
              <Badge key={t} tone={t.toLowerCase().includes('fast') ? 'violet' : t.toLowerCase().includes('cheap') || t.toLowerCase().includes('value') ? 'green' : 'blue'}>
                {t}
              </Badge>
            ))}
            {!r.meets_constraints && <Badge tone="amber">misses a constraint</Badge>}
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:grid-cols-[auto_1fr_auto_auto_auto]">
            <div>
              <div className="text-2xl font-extrabold tabular-nums">{r.departure_time}</div>
              <div className="text-xs font-semibold text-slate-500">{r.source}</div>
            </div>
            <div className="relative hidden h-8 items-center sm:flex">
              <div className="h-px flex-1 border-t-2 border-dashed border-slate-300 dark:border-white/15" />
              <span className="mx-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">{hours(r.duration_hours)}</span>
              <div className="h-px flex-1 border-t-2 border-dashed border-slate-300 dark:border-white/15" />
            </div>
            <span className="text-center text-xs text-slate-400 sm:hidden">{hours(r.duration_hours)}</span>
            <div className="text-right sm:text-left">
              <div className="text-2xl font-extrabold tabular-nums">{r.arrival_time}</div>
              <div className="text-xs font-semibold text-slate-500">{r.destination}</div>
            </div>
            <div className="col-span-3 flex items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:col-span-2 sm:justify-end sm:border-0 sm:pt-0 dark:border-white/5">
              <div className="sm:text-right">
                <div className="text-xs text-slate-500">{r.fare_class} fare</div>
                <div className="text-lg font-bold">{inr(r.fare_estimate_inr)}</div>
              </div>
              <div className="w-28">
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Match</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{pct(r.composite_score)}</span>
                </div>
                <Meter value={r.composite_score} className="mt-1" />
              </div>
              <ChevronDown className={cx('size-5 text-slate-400 transition', open && 'rotate-180')} />
            </div>
          </div>
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
              <div className="grid gap-5 border-t border-slate-100 p-4 sm:p-5 md:grid-cols-[1.1fr_1fr] dark:border-white/5">
                <div>
                  <div className="mb-3 text-sm font-semibold">Why this train</div>
                  <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{r.recommendation_reason}</p>
                  <div className="space-y-2.5">
                    {Object.entries(r.factor_scores).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[120px_1fr_44px] items-center gap-3 text-sm">
                        <span className="text-slate-600 dark:text-slate-400">{FACTOR_LABEL[k] ?? k}</span>
                        <Meter value={v} tone={v >= 0.7 ? 'green' : v >= 0.4 ? 'blue' : 'amber'} />
                        <span className="text-right font-mono text-xs font-semibold">{(v * 100).toFixed(0)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <MiniStat label="Confirm odds" value={r.confirmation_odds == null ? '—' : pct(r.confirmation_odds)} />
                    <MiniStat label="On time" value={pct(r.punctuality_score)} />
                    <MiniStat label="Classes" value={r.available_classes.join(' ')} />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <Link to={`/ticket?train=${r.train_number}&class=${r.fare_class}&date=${date}`}>
                      <Button variant="secondary" size="sm" className="w-full" icon={<Ticket className="size-3.5" />}>
                        Odds
                      </Button>
                    </Link>
                    <Link to={`/delay?train=${r.train_number}&station=${r.destination}&date=${date}`}>
                      <Button variant="secondary" size="sm" className="w-full" icon={<Clock4 className="size-3.5" />}>
                        Delay
                      </Button>
                    </Link>
                    <Link to={`/fare?train=${r.train_number}&class=${r.fare_class}&date=${date}&from=${r.source}&to=${r.destination}`}>
                      <Button variant="secondary" size="sm" className="w-full" icon={<BadgeIndianRupee className="size-3.5" />}>
                        Fare
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-2.5 dark:bg-white/[0.04]">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="truncate text-sm font-bold">{value}</div>
    </div>
  )
}

export default function Trains() {
  const [sp, setSp] = useSearchParams()
  const { staff } = useApp()
  const [from, setFrom] = useState<Pick<Station, 'code' | 'name' | 'lat' | 'lon'>>({ code: sp.get('from') ?? 'NDLS', name: '' })
  const [to, setTo] = useState<Pick<Station, 'code' | 'name' | 'lat' | 'lon'>>({ code: sp.get('to') ?? 'BCT', name: '' })
  const [date, setDate] = useState(sp.get('date') ?? isoDate(addDays(new Date(), 7)))
  const [persona, setPersona] = useState('budget')
  const [klass, setKlass] = useState('Any')
  const [budget, setBudget] = useState(0)
  const [deadline, setDeadline] = useState('')
  const [sort, setSort] = useState<Sort>('best')

  const body = useMemo(
    () => ({
      source_station: from.code,
      destination_station: to.code,
      journey_date: date,
      persona,
      preferred_class: klass === 'Any' ? null : klass,
      max_budget: budget > 0 ? budget : null,
      arrival_deadline: deadline || null,
    }),
    [from.code, to.code, date, persona, klass, budget, deadline],
  )
  const key = useDebounced(from.code && to.code && from.code !== to.code ? JSON.stringify(body) : null, 300)
  const { data, error, loading, reload } = useLive(key, () => api.recommend(body))

  const recs = useMemo(() => {
    const r = [...(data?.recommendations ?? [])]
    if (sort === 'cheapest') r.sort((a, b) => a.fare_estimate_inr - b.fare_estimate_inr)
    if (sort === 'fastest') r.sort((a, b) => a.duration_hours - b.duration_hours)
    if (sort === 'punctual') r.sort((a, b) => b.punctuality_score - a.punctuality_score)
    return r
  }, [data, sort])

  const setStation = (which: 'from' | 'to', s: Station) => {
    const v = { code: s.code, name: s.name, lat: s.lat, lon: s.lon }
    if (which === 'from') setFrom(v)
    else setTo(v)
    const next = new URLSearchParams(sp)
    next.set(which, s.code)
    setSp(next, { replace: true })
  }

  const weights = data?.weights_used ?? {}

  return (
    <div>
      <PageHeader eyebrow="Smart train search" title="Find the right train" subtitle="Every train that halts at both stations on the real timetable, ranked for the kind of traveller you are. Change anything — results re-rank instantly." />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4 p-5">
            <StationPicker label="From" value={from.code} name={from.name || undefined} onChange={(s) => setStation('from', s)} />
            <div className="-my-2 flex justify-center">
              <button
                onClick={() => {
                  setFrom(to)
                  setTo(from)
                }}
                className="grid size-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-brand-600 dark:border-white/10 dark:bg-white/5"
                aria-label="Swap"
              >
                <ArrowLeftRight className="size-3.5 rotate-90" />
              </button>
            </div>
            <StationPicker label="To" value={to.code} name={to.name || undefined} onChange={(s) => setStation('to', s)} />
            <label className="block">
              <span className="label">Journey date</span>
              <input type="date" className="input" value={date} min={isoDate(new Date())} onChange={(e) => setDate(e.target.value)} />
            </label>
          </Card>

          <Card className="space-y-5 p-5">
            <div>
              <span className="label">I am travelling as</span>
              <div className="grid grid-cols-3 gap-2">
                {PERSONAS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setPersona(p.value)}
                    className={cx(
                      'flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition',
                      persona === p.value
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300 dark:border-white/10 dark:text-slate-400',
                    )}
                  >
                    <p.icon className="size-4" />
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className="label">Class</span>
              <Segmented size="sm" value={klass} onChange={setKlass} options={CLASSES.map((c) => ({ value: c, label: c }))} />
            </div>
            <Slider label="Max budget" value={budget} min={0} max={6000} step={100} onChange={setBudget} format={(v) => (v === 0 ? 'No limit' : inr(v))} />
            <label className="block">
              <span className="label">Arrive by (optional)</span>
              <input type="time" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </label>
          </Card>

          {Object.keys(weights).length > 0 && (
            <Card className="p-5">
              <div className="label">How “{persona}” is weighted</div>
              <div className="mt-2 flex h-3 overflow-hidden rounded-full">
                {Object.entries(weights).map(([k, w], i) => (
                  <motion.div
                    key={k}
                    layout
                    title={`${FACTOR_LABEL[k] ?? k}: ${(w * 100).toFixed(0)}%`}
                    className={['bg-brand-500', 'bg-emerald-500', 'bg-saffron-500', 'bg-violet-500', 'bg-cyan-500'][i % 5]}
                    animate={{ width: `${w * 100}%` }}
                  />
                ))}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {Object.entries(weights).map(([k, w], i) => (
                  <div key={k} className="flex items-center gap-1.5">
                    <span className={cx('size-2 rounded-full', ['bg-brand-500', 'bg-emerald-500', 'bg-saffron-500', 'bg-violet-500', 'bg-cyan-500'][i % 5])} />
                    <span className="text-slate-600 dark:text-slate-400">{FACTOR_LABEL[k] ?? k}</span>
                    <span className="ml-auto font-mono font-semibold">{(w * 100).toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-500">
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Search className="size-4 animate-pulse" /> Searching the timetable…
                </span>
              ) : data ? (
                <>
                  <b className="text-slate-800 dark:text-slate-100">{recs.length}</b> trains · {from.code} → {to.code}
                </>
              ) : null}
            </div>
            <Segmented
              size="sm"
              value={sort}
              onChange={setSort}
              options={[
                { value: 'best', label: 'Best match' },
                { value: 'cheapest', label: 'Cheapest' },
                { value: 'fastest', label: 'Fastest' },
                { value: 'punctual', label: 'Most punctual' },
              ]}
            />
          </div>

          {error && <ErrorBox message={error} onRetry={reload} />}
          {from.code === to.code && <ErrorBox message="Origin and destination are the same station." />}
          {data?.message && <div className="rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{data.message}</div>}

          {loading && !data && (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-36" />
              ))}
            </div>
          )}

          <div className={cx('space-y-3 transition', loading && data && 'opacity-60')}>
            <AnimatePresence mode="popLayout">
              {recs.map((r, i) => (
                <TrainCard key={r.train_number + r.source} r={r} idx={i} date={date} />
              ))}
            </AnimatePresence>
          </div>

          {data && recs.length === 0 && !loading && (
            <Card>
              <Empty icon={<TrainFront className="size-6" />} title="No direct trains on this route" body="Try a nearby station, or see the one-change connections below." />
            </Card>
          )}

          {data && data.connections.length > 0 && (
            <Card className="p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <Repeat className="size-4 text-brand-500" /> One-change connections
              </div>
              <div className="space-y-3">
                {data.connections.map((c, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="font-semibold">via {c.via}</span>
                      <span className="text-slate-500">
                        {hours(c.total_hours)} · {c.layover_minutes} min layover · <b className="text-slate-800 dark:text-slate-100">{inr(c.total_fare_inr)}</b>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      {c.legs.map((l, j) => (
                        <span key={j} className="flex items-center gap-2">
                          {j > 0 && <span className="text-slate-400">→</span>}
                          <span className="rounded-lg bg-slate-100 px-2 py-1 dark:bg-white/5">
                            <b className="font-mono">{l.train_number}</b> {l.source} {l.departure_time} → {l.destination} {l.arrival_time}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {data && staff && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Card className="p-4 text-sm">
                  <div className="label">Fairness check</div>
                  <div className="flex items-center justify-between">
                    <span>Affordability disparate-impact ratio</span>
                    <Badge tone={data.bias_flag ? 'red' : 'green'}>{data.disparate_impact_ratio.toFixed(2)}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">Target ≥ 0.80 so budget trains are not crowded out of the list.</div>
                </Card>
                <Card className="p-4">
                  <IndiaMap className="mx-auto h-40" animateTrain={false} highlight={[from, to].filter((s) => s.lat != null).map((s) => ({ code: s.code, lat: s.lat as number, lon: s.lon as number, label: s.code }))} />
                </Card>
              </div>
              <GovReceipt badge={data.governance_telemetry} />
              {recs[0] && (
                <OutcomeReporter
                  auditId={data.governance_telemetry?.audit_id}
                  prompt="Which train did the passenger actually choose? (feeds hit@3 / MRR)"
                  options={recs.slice(0, 4).map((r) => ({ label: r.train_number, value: r.train_number }))}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
