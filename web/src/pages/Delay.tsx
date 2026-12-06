import { AnimatePresence, motion } from 'framer-motion'
import { AlertOctagon, AlertTriangle, CloudFog, Info, Route as RouteIcon, TrainFront, Waves } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DriverBars, GovReceipt, OutcomeReporter } from '../components/Explain'
import { IndiaMap } from '../components/IndiaMap'
import { TrainPicker } from '../components/Pickers'
import { AnimatedNumber, Badge, Button, Card, CardHeader, ErrorBox, PageHeader, Skeleton, Slider, Toggle, cx } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { addDays, isoDate, mins, pct } from '../lib/format'
import { useDebounced, useLive } from '../lib/hooks'
import type { TrainRoute } from '../lib/types'

const SCENARIOS = [
  { label: 'Clear day', weather: 0.05, congestion: 0.2 },
  { label: 'Monsoon rain', weather: 0.6, congestion: 0.55 },
  { label: 'Dense fog + congestion', weather: 0.95, congestion: 0.9 },
]

const tooltipStyle = { borderRadius: 12, border: '1px solid rgb(148 163 184 / 0.3)', fontSize: 12 }

function DelayRange({ lo, mid, hi }: { lo: number; mid: number; hi: number }) {
  const max = Math.max(60, hi * 1.25)
  const x = (v: number) => `${(Math.max(0, v) / max) * 100}%`
  return (
    <div className="relative mt-6 mb-2 h-10">
      <div className="absolute top-4 h-2 w-full rounded-full bg-gradient-to-r from-emerald-200 via-amber-200 to-rose-300 opacity-50 dark:opacity-30" />
      <motion.div className="absolute top-4 h-2 rounded-full bg-brand-500/50" animate={{ left: x(lo), width: `calc(${x(hi)} - ${x(lo)})` }} transition={{ duration: 0.6 }} />
      <motion.div className="absolute top-2 h-6 w-1 -translate-x-1/2 rounded-full bg-brand-600 shadow" animate={{ left: x(mid) }} transition={{ type: 'spring', stiffness: 200, damping: 20 }} />
      <motion.span className="absolute top-8 -translate-x-1/2 text-[11px] text-slate-500" animate={{ left: x(lo) }}>
        {Math.round(lo)}
      </motion.span>
      <motion.span className="absolute top-8 -translate-x-1/2 text-[11px] text-slate-500" animate={{ left: x(hi) }}>
        {Math.round(hi)}
      </motion.span>
    </div>
  )
}

export default function Delay() {
  const [sp] = useSearchParams()
  const { staff } = useApp()
  const [train, setTrain] = useState({ number: sp.get('train') ?? '12951', name: '' })
  const [route, setRoute] = useState<TrainRoute | null>(null)
  const [station, setStation] = useState(sp.get('station') ?? '')
  const [date, setDate] = useState(sp.get('date') ?? isoDate(addDays(new Date(), 1)))
  const [autoWeather, setAutoWeather] = useState(true)
  const [autoCong, setAutoCong] = useState(true)
  const [weather, setWeather] = useState(0.2)
  const [cong, setCong] = useState(0.4)
  const [sweep, setSweep] = useState<{ code: string; km: number; delay: number; lo: number; hi: number }[] | null>(null)
  const [sweepBusy, setSweepBusy] = useState(false)
  const haltList = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let live = true
    setSweep(null)
    api
      .route(train.number)
      .then((r) => {
        if (!live) return
        setRoute(r)
        setTrain((t) => ({ ...t, name: r.name }))
        setStation((s) => (s && r.halts.some((h) => h.code === s) ? s : r.halts[r.halts.length - 1]?.code ?? ''))
      })
      .catch(() => live && setRoute(null))
    return () => {
      live = false
    }
  }, [train.number])

  useEffect(() => {
    haltList.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [station])

  const body = useMemo(
    () => ({
      train_number: train.number,
      station_code: station,
      journey_date: date,
      weather_index: autoWeather ? null : weather,
      congestion_index: autoCong ? null : cong,
    }),
    [train.number, station, date, autoWeather, weather, autoCong, cong],
  )
  const key = useDebounced(station ? JSON.stringify(body) : null, 300)
  const { data, error, loading, reload } = useLive(key, () => api.delay(body))

  const runSweep = async () => {
    if (!route) return
    setSweepBusy(true)
    const halts = route.halts.slice(1)
    const step = Math.max(1, Math.floor(halts.length / 8))
    const pick = halts.filter((_, i) => i % step === 0 || i === halts.length - 1).slice(0, 10)
    try {
      const res = await Promise.all(
        pick.map((h) =>
          api.delay({ ...body, station_code: h.code }).then((r) => ({
            code: h.code,
            km: Math.round(h.km),
            delay: Math.round(r.predicted_delay_minutes),
            lo: Math.round(r.confidence_interval.lower_bound ?? 0),
            hi: Math.round(r.confidence_interval.upper_bound ?? 0),
          })),
        ),
      )
      setSweep(res)
    } finally {
      setSweepBusy(false)
    }
  }

  const halt = route?.halts.find((h) => h.code === station)
  const d = data?.predicted_delay_minutes ?? 0
  const tone = d < 15 ? 'text-emerald-600 dark:text-emerald-400' : d < 45 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-600 dark:text-rose-400'

  return (
    <div>
      <PageHeader
        eyebrow="Delay & disruption"
        title="How late will my train be?"
        subtitle="Pick a halt on the route. Weather comes from the live Open-Meteo forecast and congestion from the station’s own history — or drag the sliders to ask “what if?”."
        right={
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((s) => (
              <Button
                key={s.label}
                size="sm"
                variant="secondary"
                icon={<CloudFog className="size-3.5" />}
                onClick={() => {
                  setAutoWeather(false)
                  setAutoCong(false)
                  setWeather(s.weather)
                  setCong(s.congestion)
                }}
              >
                {s.label}
              </Button>
            ))}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="space-y-4 p-5">
            <TrainPicker label="Train" value={train.number} name={train.name || undefined} onChange={(t) => setTrain({ number: t.number, name: t.name })} />
            <label className="block">
              <span className="label">Journey date</span>
              <input type="date" className="input" value={date} min={isoDate(new Date())} onChange={(e) => setDate(e.target.value)} />
            </label>
            <div>
              <span className="label">Halt ({route?.halts.length ?? 0} stops)</span>
              <div ref={haltList} className="scrollbar-thin max-h-56 overflow-y-auto rounded-xl border border-slate-200 p-1 dark:border-white/10">
                {route?.halts.slice(1).map((h) => (
                  <button
                    key={h.code + h.seq}
                    data-active={h.code === station}
                    onClick={() => setStation(h.code)}
                    className={cx(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition',
                      h.code === station ? 'bg-brand-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-white/5',
                    )}
                  >
                    <span className={cx('w-11 font-mono text-xs font-bold', h.code === station ? 'text-white' : 'text-brand-600 dark:text-brand-300')}>{h.code}</span>
                    <span className="flex-1 truncate">{h.name}</span>
                    <span className={cx('font-mono text-xs', h.code === station ? 'text-white/80' : 'text-slate-400')}>{h.arrival ?? h.departure}</span>
                  </button>
                ))}
                {!route && <Skeleton className="h-40" />}
              </div>
            </div>
          </Card>
          <Card className="space-y-5 p-5">
            <div className="space-y-3">
              <Toggle checked={autoWeather} onChange={setAutoWeather} label="Live weather forecast" description="Off = set the weather yourself" />
              <AnimatePresence>
                {!autoWeather && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <Slider label="Adverse weather" value={weather} min={0} max={1} step={0.05} onChange={setWeather} format={(v) => (v < 0.2 ? 'Clear' : v < 0.5 ? 'Rain' : v < 0.8 ? 'Storm' : 'Dense fog')} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-white/5">
              <Toggle checked={autoCong} onChange={setAutoCong} label="Station history congestion" description="Off = set congestion yourself" />
              <AnimatePresence>
                {!autoCong && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <Slider label="Station congestion" value={cong} min={0} max={1} step={0.05} onChange={setCong} format={(v) => `${Math.round(v * 100)}/100`} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          {error && <ErrorBox message={error} onRetry={reload} />}

          <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
            <Card className={cx('p-6 transition', loading && 'opacity-80')}>
              {data ? (
                <>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="text-sm text-slate-500">
                        Expected arrival delay at <b className="text-slate-800 dark:text-slate-100">{halt?.name ?? station}</b>
                      </div>
                      <div className={cx('mt-1 text-6xl font-extrabold tracking-tight', tone)}>
                        <AnimatedNumber value={d} format={(v) => `${Math.round(v)}`} />
                        <span className="ml-1 text-2xl font-bold">min</span>
                      </div>
                    </div>
                    <div className="text-right text-sm">
                      <div className="text-slate-500">Scheduled</div>
                      <div className="font-mono text-xl font-bold">{data.scheduled_time ?? '—'}</div>
                      {data.distance_from_origin_km != null && <div className="text-xs text-slate-500">{Math.round(data.distance_from_origin_km)} km from origin</div>}
                    </div>
                  </div>
                  <DelayRange lo={data.confidence_interval.lower_bound ?? d} mid={d} hi={data.confidence_interval.upper_bound ?? d} />
                  <div className="text-xs text-slate-500">80 % of the time the delay falls inside the blue band (minutes).</div>
                  <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-slate-50 py-2.5 dark:bg-white/[0.04]">
                      <div className="text-[11px] text-slate-500">Leaves origin late by</div>
                      <div className="font-bold">{mins(data.departure_delay_minutes)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 py-2.5 dark:bg-white/[0.04]">
                      <div className="text-[11px] text-slate-500">P(over 1 hour)</div>
                      <div className="font-bold">{pct(data.disruption_probability, 1)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 py-2.5 dark:bg-white/[0.04]">
                      <div className="text-[11px] text-slate-500">Congestion</div>
                      <div className="font-bold">{data.congestion_level}</div>
                    </div>
                  </div>
                </>
              ) : (
                <Skeleton className="h-56" />
              )}
            </Card>

            <Card className="p-3">
              <IndiaMap
                className="aspect-[300/330] w-full"
                route={route?.halts.map((h) => ({ code: h.code, name: h.name, lat: h.lat ?? NaN, lon: h.lon ?? NaN, label: h.arrival ?? h.departure ?? '' })) ?? []}
                highlight={halt?.lat != null ? [{ code: halt.code, lat: halt.lat, lon: halt.lon as number, label: halt.code }] : []}
                animateTrain
              />
            </Card>
          </div>

          {data && data.alerts.length > 0 && (
            <div className="grid gap-3 md:grid-cols-2">
              {data.alerts.map((a, i) => (
                <motion.div
                  key={a.title + i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cx(
                    'flex gap-3 rounded-2xl border p-4 text-sm',
                    a.severity === 'CRITICAL' && 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10',
                    a.severity === 'WARNING' && 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10',
                    a.severity === 'INFO' && 'border-brand-200 bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10',
                  )}
                >
                  {a.severity === 'CRITICAL' ? <AlertOctagon className="size-5 shrink-0 text-rose-500" /> : a.severity === 'WARNING' ? <AlertTriangle className="size-5 shrink-0 text-amber-500" /> : <Info className="size-5 shrink-0 text-brand-500" />}
                  <div>
                    <div className="font-semibold">{a.title}</div>
                    <div className="mt-0.5 text-slate-600 dark:text-slate-300">{a.message}</div>
                    {a.action && <div className="mt-1 font-medium">→ {a.action}</div>}
                  </div>
                </motion.div>
              ))}
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="Why this delay" subtitle="Minutes each factor adds or removes (SHAP)" icon={<Waves className="size-4" />} />
              <div className="p-5">
                {data ? (
                  <DriverBars
                    items={data.delay_drivers.map((x) => ({ label: x.factor, value: x.impact_minutes, detail: x.display }))}
                    format={(v) => `${v.toFixed(1)} min`}
                    positiveLabel="adds delay"
                    negativeLabel="saves time"
                    invertColors
                  />
                ) : (
                  <Skeleton className="h-48" />
                )}
                {data && (
                  <div className="mt-4 flex flex-wrap gap-1.5 text-[11px]">
                    <Badge tone="blue">weather: {data.weather_source}</Badge>
                    <Badge tone="blue">congestion: {data.congestion_source}</Badge>
                  </div>
                )}
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Delay along the route"
                subtitle="Run the model at up to 10 halts"
                icon={<RouteIcon className="size-4" />}
                right={
                  <Button size="sm" variant="secondary" loading={sweepBusy} onClick={runSweep} disabled={!route}>
                    {sweep ? 'Refresh' : 'Run'}
                  </Button>
                }
              />
              <div className="h-64 p-5">
                {sweep ? (
                  <ResponsiveContainer>
                    <AreaChart data={sweep} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="dg" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#3b6cf6" stopOpacity={0.35} />
                          <stop offset="1" stopColor="#3b6cf6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgb(148 163 184 / 0.2)" />
                      <XAxis dataKey="code" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} unit="m" />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${v} min`, n === 'delay' ? 'Expected' : n === 'hi' ? 'Upper (80%)' : 'Lower']} />
                      <Area type="monotone" dataKey="hi" stroke="none" fill="#3b6cf6" fillOpacity={0.08} />
                      <Area type="monotone" dataKey="delay" stroke="#3b6cf6" strokeWidth={2.5} fill="url(#dg)" animationDuration={800} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="grid h-full place-items-center text-center text-sm text-slate-500">See how delay builds up as the train travels.</div>
                )}
              </div>
            </Card>
          </div>

          {data && data.alternative_options.length > 0 && (
            <Card className="p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <TrainFront className="size-4 text-brand-500" /> Faster alternatives that also stop at {station}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {data.alternative_options.map((a) => (
                  <div key={a.train_number} className="rounded-xl border border-slate-200 p-3.5 text-sm dark:border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        <span className="font-mono text-brand-600 dark:text-brand-300">{a.train_number}</span> {a.train_name}
                      </span>
                      <Badge tone="green">−{Math.round(a.delay_advantage_minutes)} min</Badge>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {a.departure_time} → {a.arrival_time} · {a.reason}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {staff && data && (
            <div className="space-y-3">
              <GovReceipt badge={data.governance_telemetry} />
              <OutcomeReporter auditId={data.governance_telemetry?.audit_id} prompt="How late did the train actually arrive?" numeric={{ placeholder: 'e.g. 35', unit: 'minutes' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
