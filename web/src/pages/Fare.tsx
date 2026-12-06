import { motion } from 'framer-motion'
import { BadgeIndianRupee, CalendarCheck, Layers, PiggyBank, Receipt, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DriverBars, GovReceipt, OutcomeReporter } from '../components/Explain'
import { TrainPicker } from '../components/Pickers'
import { AnimatedNumber, Badge, Button, Card, CardHeader, ErrorBox, PageHeader, Segmented, Skeleton, Slider, Toggle, cx } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { addDays, inr, isoDate, prettyDate } from '../lib/format'
import { useDebounced, useLive } from '../lib/hooks'
import type { TrainRoute } from '../lib/types'

const DEMAND_COLOR: Record<string, string> = { Low: '#10b981', Moderate: '#3b6cf6', High: '#f59e0b', Surge: '#f43f5e' }
const tooltipStyle = { borderRadius: 12, border: '1px solid rgb(148 163 184 / 0.3)', fontSize: 12 }

export default function Fare() {
  const [sp] = useSearchParams()
  const { staff } = useApp()
  const [train, setTrain] = useState({ number: sp.get('train') ?? '12951', name: '', classes: [] as string[] })
  const [klass, setKlass] = useState(sp.get('class') ?? '3A')
  const [date, setDate] = useState(sp.get('date') ?? isoDate(addDays(new Date(), 30)))
  const [tatkal, setTatkal] = useState(false)
  const [route, setRoute] = useState<TrainRoute | null>(null)
  const [from, setFrom] = useState(sp.get('from') ?? '')
  const [to, setTo] = useState(sp.get('to') ?? '')
  const [scrub, setScrub] = useState<number | null>(null)
  const [cmp, setCmp] = useState<{ c: string; fare: number }[] | null>(null)
  const [cmpBusy, setCmpBusy] = useState(false)

  useEffect(() => {
    let live = true
    setCmp(null)
    api.route(train.number).then((r) => {
      if (!live) return
      setRoute(r)
      setTrain((t) => ({ ...t, name: r.name, classes: r.classes }))
      if (!r.classes.includes(klass)) setKlass(r.classes.includes('3A') ? '3A' : r.classes[0])
      setFrom((f) => (r.halts.some((h) => h.code === f) ? f : r.source))
      setTo((t) => (r.halts.some((h) => h.code === t) ? t : r.destination))
    }).catch(() => {})
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [train.number])

  const body = useMemo(
    () => ({
      train_number: train.number,
      journey_class: klass,
      journey_date: date,
      tatkal_flag: tatkal,
      source_station: from || null,
      destination_station: to || null,
    }),
    [train.number, klass, date, tatkal, from, to],
  )
  const key = useDebounced(route ? JSON.stringify(body) : null, 300)
  const { data, error, loading, reload } = useLive(key, () => api.fare(body))

  useEffect(() => setScrub(null), [data?.forecast_curve.length])

  const curve = useMemo(
    () =>
      (data?.forecast_curve ?? [])
        .slice()
        .sort((a, b) => b.days_to_departure - a.days_to_departure)
        .map((p) => ({ ...p, label: prettyDate(p.forecast_date) })),
    [data],
  )
  const maxDays = curve[0]?.days_to_departure ?? 0
  const sel = scrub == null ? null : curve.find((p) => p.days_to_departure === scrub) ?? null
  const best = curve.length ? curve.reduce((a, b) => (b.predicted_fare_inr < a.predicted_fare_inr ? b : a)) : null
  const shownFare = sel?.predicted_fare_inr ?? data?.current_predicted_fare_inr ?? 0

  const runCompare = async () => {
    setCmpBusy(true)
    try {
      const res = await Promise.all(train.classes.map((c) => api.fare({ ...body, journey_class: c }).then((r) => ({ c, fare: Math.round(r.current_predicted_fare_inr) }))))
      setCmp(res.sort((a, b) => a.fare - b.fare))
    } finally {
      setCmpBusy(false)
    }
  }

  const fb = data?.fare_breakdown ?? {}
  const breakdown = ['base_fare', 'reservation_charge', 'superfast_charge', 'tatkal_charge', 'gst'].map((k) => ({ k, v: Number(fb[k] ?? 0) })).filter((x) => x.v > 0)
  const bdTotal = breakdown.reduce((a, b) => a + b.v, 0) || 1
  const BD_LABEL: Record<string, string> = { base_fare: 'Base fare', reservation_charge: 'Reservation', superfast_charge: 'Superfast', tatkal_charge: 'Tatkal', gst: 'GST' }
  const BD_COLOR = ['bg-brand-500', 'bg-violet-500', 'bg-cyan-500', 'bg-saffron-500', 'bg-emerald-500']

  return (
    <div>
      <PageHeader eyebrow="Dynamic fare forecast" title="When should I book?" subtitle="Day-by-day fare forecast from today until departure, built on official Railway Board fares plus a demand model. Drag along the curve to see the fare on any booking day." />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="space-y-5 p-5 lg:sticky lg:top-24 lg:self-start">
          <TrainPicker label="Train" value={train.number} name={train.name || undefined} onChange={(t) => setTrain({ number: t.number, name: t.name, classes: t.classes })} />
          {route && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="label">Board at</span>
                <select className="input" value={from} onChange={(e) => setFrom(e.target.value)}>
                  {route.halts.slice(0, -1).map((h) => (
                    <option key={h.code + h.seq} value={h.code}>
                      {h.code} · {h.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="label">Get off at</span>
                <select className="input" value={to} onChange={(e) => setTo(e.target.value)}>
                  {route.halts
                    .filter((h) => h.seq > (route.halts.find((x) => x.code === from)?.seq ?? -1))
                    .map((h) => (
                      <option key={h.code + h.seq} value={h.code}>
                        {h.code} · {h.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}
          <div>
            <span className="label">Class</span>
            <Segmented size="sm" value={klass} onChange={setKlass} options={(train.classes.length ? train.classes : ['SL', '3A', '2A', '1A']).map((c) => ({ value: c, label: c }))} />
          </div>
          <label className="block">
            <span className="label">Journey date</span>
            <input type="date" className="input" value={date} min={isoDate(addDays(new Date(), 1))} onChange={(e) => setDate(e.target.value)} />
          </label>
          <Toggle checked={tatkal} onChange={setTatkal} label="Tatkal booking" description="Opens one day before departure" />
        </Card>

        <div className="min-w-0 space-y-5">
          {error && <ErrorBox message={error} onRetry={reload} />}
          {data?.pricing_anomaly && (
            <div className="flex gap-2 rounded-xl bg-amber-50 p-3.5 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              <TriangleAlert className="size-4 shrink-0" /> {data.pricing_anomaly}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5 sm:col-span-1">
              <div className="text-sm text-slate-500">{sel ? `If you book on ${prettyDate(sel.forecast_date)}` : 'Fare if you book today'}</div>
              <div className="mt-1 text-4xl font-extrabold tracking-tight">
                {data ? <AnimatedNumber value={shownFare} format={(v) => inr(v)} /> : <Skeleton className="h-10 w-32" />}
              </div>
              {data && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={sel?.demand_level === 'Surge' || data.demand_level === 'Surge' ? 'red' : 'blue'}>{sel?.demand_level ?? data.demand_level} demand</Badge>
                  <Badge tone="slate">×{data.surge_multiplier.toFixed(2)} of base</Badge>
                  <Badge tone="violet">{data.pricing_rule}</Badge>
                </div>
              )}
            </Card>
            <Card className="relative overflow-hidden p-5 sm:col-span-2">
              <div className="absolute -top-6 -right-6 size-28 rounded-full bg-emerald-400/10" />
              <div className="flex items-start gap-3">
                <div className="grid size-10 place-items-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CalendarCheck className="size-5" />
                </div>
                <div>
                  <div className="text-sm text-slate-500">Best time to book</div>
                  <div className="text-lg font-bold">{data?.optimal_booking_window ?? '…'}</div>
                  {best && data && (
                    <div className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                      Lowest forecast {inr(best.predicted_fare_inr)} · official fare {inr(data.base_fare_inr)}
                      {data.demand_surge_from_days != null && <> · demand turns high from {data.demand_surge_from_days} days out</>}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Fare forecast until departure" subtitle="Dots coloured by demand · drag the slider or hover the chart" icon={<BadgeIndianRupee className="size-4" />} />
            <div className={cx('h-72 px-3 pt-4 transition', loading && 'opacity-60')}>
              {curve.length ? (
                <ResponsiveContainer>
                  <AreaChart
                    data={curve}
                    margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
                    onMouseMove={(s) => {
                      const i = s?.activeTooltipIndex
                      if (i != null && curve[Number(i)]) setScrub(curve[Number(i)].days_to_departure)
                    }}
                  >
                    <defs>
                      <linearGradient id="fg" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#f98f1d" stopOpacity={0.35} />
                        <stop offset="1" stopColor="#f98f1d" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(148 163 184 / 0.2)" />
                    <XAxis dataKey="days_to_departure" reversed={false} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}d`} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}`} domain={['dataMin - 100', 'dataMax + 100']} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [inr(Number(v)), 'Fare']} labelFormatter={(l) => `${l} days before departure`} />
                    {data && <ReferenceLine y={data.base_fare_inr} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: 'official fare', fontSize: 10, fill: '#94a3b8', position: 'insideTopLeft' }} />}
                    <Area type="monotone" dataKey="predicted_fare_inr" stroke="#f98f1d" strokeWidth={2.5} fill="url(#fg)" animationDuration={700} dot={(p) => <circle key={p.index} cx={p.cx} cy={p.cy} r={3.5} fill={DEMAND_COLOR[(p.payload as { demand_level: string }).demand_level] ?? '#3b6cf6'} stroke="white" strokeWidth={1} />} />
                    {best && <ReferenceDot x={best.days_to_departure} y={best.predicted_fare_inr} r={7} fill="#10b981" stroke="white" strokeWidth={2} />}
                    {sel && <ReferenceLine x={sel.days_to_departure} stroke="#3b6cf6" strokeWidth={1.5} />}
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Skeleton className="h-full" />
              )}
            </div>
            <div className="px-5 pt-2 pb-5">
              {curve.length > 1 && (
                <Slider
                  label="Book this many days before departure"
                  value={scrub ?? maxDays}
                  min={curve[curve.length - 1].days_to_departure}
                  max={maxDays}
                  onChange={(v) => {
                    const nearest = curve.reduce((a, b) => (Math.abs(b.days_to_departure - v) < Math.abs(a.days_to_departure - v) ? b : a))
                    setScrub(nearest.days_to_departure)
                  }}
                  format={(v) => `${v} days`}
                />
              )}
              <div className="mt-3 flex flex-wrap gap-3 text-xs">
                {Object.entries(DEMAND_COLOR).map(([k, c]) => (
                  <span key={k} className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: c }} />
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="Official fare breakdown" subtitle={fb.tariff_table ? `${fb.tariff_table} · ${fb.distance_km} km` : undefined} icon={<Receipt className="size-4" />} />
              <div className="p-5">
                {breakdown.length ? (
                  <>
                    <div className="flex h-4 overflow-hidden rounded-full">
                      {breakdown.map((b, i) => (
                        <motion.div key={b.k} className={BD_COLOR[i]} initial={{ width: 0 }} animate={{ width: `${(b.v / bdTotal) * 100}%` }} title={BD_LABEL[b.k]} />
                      ))}
                    </div>
                    <ul className="mt-4 space-y-2 text-sm">
                      {breakdown.map((b, i) => (
                        <li key={b.k} className="flex items-center gap-2">
                          <span className={cx('size-2.5 rounded-full', BD_COLOR[i])} />
                          <span className="flex-1">{BD_LABEL[b.k]}</span>
                          <span className="font-mono font-semibold">{inr(b.v)}</span>
                        </li>
                      ))}
                      <li className="flex items-center justify-between border-t border-slate-100 pt-2 font-bold dark:border-white/10">
                        <span>Total official fare</span>
                        <span className="font-mono">{inr(Number(fb.total ?? bdTotal))}</span>
                      </li>
                    </ul>
                  </>
                ) : (
                  <Skeleton className="h-40" />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Compare classes"
                subtitle="Same train and date, every class"
                icon={<Layers className="size-4" />}
                right={
                  <Button size="sm" variant="secondary" loading={cmpBusy} onClick={runCompare} disabled={!train.classes.length}>
                    {cmp ? 'Refresh' : 'Compare'}
                  </Button>
                }
              />
              <div className="h-56 p-5">
                {cmp ? (
                  <ResponsiveContainer>
                    <BarChart data={cmp} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="c" tick={{ fontSize: 12, fontWeight: 600 }} width={36} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v) => [inr(Number(v)), 'Fare']} cursor={{ fill: 'rgb(59 108 246 / 0.06)' }} />
                      <Bar dataKey="fare" radius={[0, 6, 6, 0]} label={{ position: 'right', fontSize: 11, formatter: (v: unknown) => inr(Number(v)) }} animationDuration={600}>
                        {cmp.map((x) => (
                          <Cell key={x.c} fill={x.c === klass ? '#f98f1d' : '#3b6cf6'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="grid h-full place-items-center text-sm text-slate-500">See every class side by side.</div>
                )}
              </div>
            </Card>
          </div>

          {data && data.cost_saving_alternatives.length > 0 && (
            <Card className="p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <PiggyBank className="size-4 text-emerald-500" /> Ways to save
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                {data.cost_saving_alternatives.map((a, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 text-sm dark:border-emerald-500/20 dark:bg-emerald-500/5">
                    <div className="flex items-center justify-between">
                      <Badge tone="green">{a.alternative_type}</Badge>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">save {inr(a.potential_savings_inr)}</span>
                    </div>
                    <div className="mt-2 text-slate-600 dark:text-slate-300">{a.description}</div>
                  </motion.div>
                ))}
              </div>
            </Card>
          )}

          {data && (
            <Card>
              <CardHeader title="What moves the price" subtitle="Rupee contribution of each factor (SHAP)" icon={<BadgeIndianRupee className="size-4" />} />
              <div className="p-5">
                <DriverBars items={data.fare_drivers.slice(0, 8).map((d) => ({ label: d.driver, value: d.contribution_inr }))} format={(v) => inr(v)} positiveLabel="raises fare" negativeLabel="lowers fare" invertColors />
              </div>
            </Card>
          )}

          {staff && data && (
            <div className="space-y-3">
              <GovReceipt badge={data.governance_telemetry} />
              <OutcomeReporter auditId={data.governance_telemetry?.audit_id} prompt="What fare did the passenger actually pay?" numeric={{ placeholder: 'e.g. 2450', unit: '₹' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
