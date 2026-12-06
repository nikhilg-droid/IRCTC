import { motion } from 'framer-motion'
import { BedDouble, History, LineChart as LineIcon, Lightbulb, Ticket as TicketIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DriverBars, GovReceipt, OutcomeReporter } from '../components/Explain'
import { TrainPicker } from '../components/Pickers'
import { AnimatedNumber, Badge, Button, Card, CardHeader, ErrorBox, Gauge, PageHeader, Segmented, Skeleton, Slider, Toggle, cx } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { addDays, isoDate, pct } from '../lib/format'
import { useDebounced, useLive } from '../lib/hooks'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const BERTH_COLORS = ['#3b6cf6', '#10b981', '#f98f1d', '#8b5cf6', '#06b6d4', '#f43f5e']

const SCENARIOS = [
  { label: 'Comfortable', train: '12951', name: 'Mumbai Central-New Delhi Rajdhani Express', klass: '3A', quota: 'GN', wl: 8, days: 30 },
  { label: 'Borderline', train: '12301', name: 'Howrah-New Delhi Rajdhani Express', klass: '3A', quota: 'GN', wl: 40, days: 10 },
  { label: 'Tatkal, high WL', train: '12627', name: 'Karnataka Express', klass: 'SL', quota: 'TQ', wl: 120, days: 1 },
]

const tooltipStyle = { borderRadius: 12, border: '1px solid rgb(148 163 184 / 0.3)', fontSize: 12 }

export default function Ticket() {
  const [sp] = useSearchParams()
  const { staff } = useApp()
  const [train, setTrain] = useState({ number: sp.get('train') ?? '12951', name: '' })
  const [klass, setKlass] = useState(sp.get('class') ?? '3A')
  const [quota, setQuota] = useState('GN')
  const [date, setDate] = useState(sp.get('date') ?? isoDate(addDays(new Date(), 14)))
  const [wl, setWl] = useState(25)
  const [senior, setSenior] = useState(false)
  const [divyang, setDivyang] = useState(false)
  const [curve, setCurve] = useState<{ wl: number; p: number }[] | null>(null)
  const [curveBusy, setCurveBusy] = useState(false)

  const body = useMemo(
    () => ({
      train_number: train.number,
      journey_class: klass,
      quota,
      journey_date: date,
      current_wl_number: wl,
      seniority_flag: senior,
      disability_flag: divyang,
    }),
    [train.number, klass, quota, date, wl, senior, divyang],
  )
  const key = useDebounced(JSON.stringify(body), 280)
  const { data, error, loading, reload } = useLive(key, () => api.ticket(body))

  const runCurve = async () => {
    setCurveBusy(true)
    const points = [1, 10, 25, 50, 80, 120, 180, 250]
    try {
      const res = await Promise.all(points.map((w) => api.ticket({ ...body, current_wl_number: w }).then((r) => ({ wl: w, p: r.confirmation_probability }))))
      setCurve(res)
    } catch {
      setCurve(null)
    } finally {
      setCurveBusy(false)
    }
  }

  const p = data?.confirmation_probability ?? 0
  const verdictTone = p >= 0.75 ? 'green' : p >= 0.45 ? 'amber' : 'red'
  const hi = data?.historical_insights
  const monthly = hi?.confirmed_pct_by_month ? Object.entries(hi.confirmed_pct_by_month).map(([m, v]) => ({ m: MONTHS[Number(m) - 1], v: Math.round(v * 100) })) : []
  const berths = data ? Object.entries(data.berth_probability_breakdown).map(([name, value]) => ({ name, value })) : []
  const status = data?.status_probabilities ?? {}

  return (
    <div>
      <PageHeader
        eyebrow="Ticket confirmation"
        title="Will my waitlisted ticket confirm?"
        subtitle="Move the sliders — the prediction updates as you drag. Based on 50,000 past bookings and an XGBoost model with SHAP explanations."
        right={
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((s) => (
              <Button
                key={s.label}
                size="sm"
                variant="secondary"
                onClick={() => {
                  setTrain({ number: s.train, name: s.name })
                  setKlass(s.klass)
                  setQuota(s.quota)
                  setWl(s.wl)
                  setDate(isoDate(addDays(new Date(), s.days)))
                  setCurve(null)
                }}
              >
                {s.label}
              </Button>
            ))}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="space-y-5 p-5 lg:sticky lg:top-24 lg:self-start">
          <TrainPicker
            label="Train"
            value={train.number}
            name={train.name || undefined}
            onChange={(t) => {
              setTrain({ number: t.number, name: t.name })
              if (!t.classes.includes(klass)) setKlass(t.classes.includes('3A') ? '3A' : t.classes[0])
              setCurve(null)
            }}
          />
          <div>
            <span className="label">Class</span>
            <Segmented size="sm" value={klass} onChange={(v) => { setKlass(v); setCurve(null) }} options={['SL', '3A', '2A', '1A', 'CC'].map((c) => ({ value: c, label: c }))} />
          </div>
          <div>
            <span className="label">Quota</span>
            <Segmented
              size="sm"
              value={quota}
              onChange={(v) => { setQuota(v); setCurve(null) }}
              options={[
                { value: 'GN', label: 'General' },
                { value: 'TQ', label: 'Tatkal' },
                { value: 'LADIES', label: 'Ladies' },
                { value: 'SENIOR', label: 'Senior' },
              ]}
            />
          </div>
          <label className="block">
            <span className="label">Journey date</span>
            <input type="date" className="input" min={isoDate(new Date())} value={date} onChange={(e) => { setDate(e.target.value); setCurve(null) }} />
          </label>
          <Slider label="Waitlist position" value={wl} min={1} max={300} onChange={setWl} format={(v) => `WL ${v}`} hint="Drag to see how the odds change." />
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-white/5">
            <Toggle checked={senior} onChange={setSenior} label="Senior citizen (60+)" />
            <Toggle checked={divyang} onChange={setDivyang} label="Divyangjan concession" />
          </div>
        </Card>

        <div className="min-w-0 space-y-5">
          {error && <ErrorBox message={error} onRetry={reload} />}

          <div className="grid gap-5 md:grid-cols-[1.1fr_1fr]">
            <Card className={cx('relative p-6 transition', loading && 'opacity-80')}>
              {!data ? (
                <Skeleton className="mx-auto h-40 w-56" />
              ) : (
                <>
                  <Gauge value={p} label={<AnimatedNumber value={p * 100} format={(v) => `${v.toFixed(0)}%`} />} sub="chance of a confirmed berth" />
                  <div className="mt-5 flex justify-center">
                    <Badge tone={verdictTone} className="px-3 py-1 text-sm">
                      {data.pnr_status_prediction}
                    </Badge>
                  </div>
                  <div className="mt-5">
                    <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                      <span>Final status at chart preparation</span>
                    </div>
                    <div className="flex h-3 overflow-hidden rounded-full">
                      {[
                        ['Confirmed', 'bg-emerald-500'],
                        ['RAC', 'bg-amber-500'],
                        ['WL', 'bg-rose-500'],
                      ].map(([k, c]) => (
                        <motion.div key={k} className={c} animate={{ width: `${(status[k] ?? 0) * 100}%` }} transition={{ duration: 0.6 }} />
                      ))}
                    </div>
                    <div className="mt-2 flex justify-between text-xs">
                      {['Confirmed', 'RAC', 'WL'].map((k, i) => (
                        <span key={k} className="flex items-center gap-1.5">
                          <span className={cx('size-2 rounded-full', ['bg-emerald-500', 'bg-amber-500', 'bg-rose-500'][i])} />
                          {k} <b>{pct(status[k])}</b>
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </Card>

            <Card>
              <CardHeader title="Likely berth" subtitle={data?.berth_estimate_basis || 'From comparable confirmed bookings'} icon={<BedDouble className="size-4" />} />
              {data ? (
                <div className="flex items-center gap-4 px-5 pb-5">
                  <div className="relative h-40 w-40 shrink-0">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={berths} dataKey="value" innerRadius={48} outerRadius={70} paddingAngle={2} stroke="none" animationDuration={600}>
                          {berths.map((_, i) => (
                            <Cell key={i} fill={BERTH_COLORS[i % BERTH_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={tooltipStyle} formatter={(v) => pct(Number(v))} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                      <div>
                        <div className="text-lg font-extrabold">{data.estimated_berth_type}</div>
                        <div className="text-[11px] text-slate-500">most likely</div>
                      </div>
                    </div>
                  </div>
                  <ul className="flex-1 space-y-1.5 text-sm">
                    {berths.map((b, i) => (
                      <li key={b.name} className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: BERTH_COLORS[i % BERTH_COLORS.length] }} />
                        <span className="flex-1">{b.name}</span>
                        <span className="font-mono text-xs font-semibold">{pct(b.value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <Skeleton className="m-5 h-40" />
              )}
            </Card>
          </div>

          {data && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3 rounded-2xl border border-saffron-300/60 bg-gradient-to-r from-orange-50 to-amber-50 p-4 text-sm dark:border-saffron-500/25 dark:from-saffron-500/10 dark:to-amber-500/5">
              <Lightbulb className="mt-0.5 size-5 shrink-0 text-saffron-500" />
              <p>{data.booking_advisory}</p>
            </motion.div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="What drives this prediction" subtitle="SHAP contribution of each factor" icon={<TicketIcon className="size-4" />} />
              <div className="p-5">
                {data ? (
                  <DriverBars
                    items={data.shap_explanation.map((s) => ({ label: s.feature_name, value: s.contribution, detail: `value: ${String(s.value)}` }))}
                    positiveLabel="raises odds"
                    negativeLabel="lowers odds"
                  />
                ) : (
                  <Skeleton className="h-48" />
                )}
              </div>
            </Card>

            <Card>
              <CardHeader title="History of similar bookings" subtitle={hi?.scope ? `${hi.comparable_bookings?.toLocaleString('en-IN')} bookings · ${hi.scope}` : undefined} icon={<History className="size-4" />} />
              <div className="p-5">
                {hi ? (
                  <>
                    <div className="mb-4 grid grid-cols-3 gap-2 text-center">
                      {[
                        ['Confirmed', hi.historical_confirmed_pct],
                        ['Cancelled', hi.cancellation_rate_pct],
                        ['This train', hi.this_train_confirmed_pct],
                      ].map(([l, v]) => (
                        <div key={l as string} className="rounded-xl bg-slate-50 py-2 dark:bg-white/[0.04]">
                          <div className="text-[11px] text-slate-500">{l}</div>
                          <div className="font-bold">{v == null ? '—' : `${(v as number).toFixed(0)}%`}</div>
                        </div>
                      ))}
                    </div>
                    {monthly.length > 0 && (
                      <div className="h-32">
                        <ResponsiveContainer>
                          <BarChart data={monthly} margin={{ top: 4, right: 0, left: -28, bottom: 0 }}>
                            <XAxis dataKey="m" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} unit="%" />
                            <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}% confirmed`, '']} cursor={{ fill: 'rgb(59 108 246 / 0.08)' }} />
                            <Bar dataKey="v" radius={[4, 4, 0, 0]} animationDuration={600}>
                              {monthly.map((m, i) => (
                                <Cell key={i} fill={MONTHS[new Date(date).getMonth()] === m.m ? '#f98f1d' : '#3b6cf6'} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                    <div className="mt-1 text-center text-[11px] text-slate-500">Confirmation rate by month · your travel month in saffron</div>
                  </>
                ) : (
                  <Skeleton className="h-48" />
                )}
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Odds across waitlist positions"
              subtitle="What-if curve for this train, class and date"
              icon={<LineIcon className="size-4" />}
              right={
                <Button size="sm" variant="secondary" loading={curveBusy} onClick={runCurve}>
                  {curve ? 'Refresh' : 'Draw curve'}
                </Button>
              }
            />
            <div className="h-56 p-5">
              {curve ? (
                <ResponsiveContainer>
                  <LineChart data={curve} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgb(148 163 184 / 0.2)" />
                    <XAxis dataKey="wl" tick={{ fontSize: 11 }} tickFormatter={(v) => `WL ${v}`} />
                    <YAxis tick={{ fontSize: 11 }} domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [pct(Number(v)), 'Confirmation']} labelFormatter={(l) => `WL ${l}`} />
                    <ReferenceLine x={curve.reduce((a, b) => (Math.abs(b.wl - wl) < Math.abs(a.wl - wl) ? b : a)).wl} stroke="#f98f1d" strokeDasharray="4 4" label={{ value: 'you', fontSize: 11, fill: '#f98f1d', position: 'top' }} />
                    <Line type="monotone" dataKey="p" stroke="#3b6cf6" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} animationDuration={800} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-sm text-slate-500">Click “Draw curve” to run the model at 8 waitlist positions.</div>
              )}
            </div>
          </Card>

          {staff && data && (
            <div className="space-y-3">
              <GovReceipt badge={data.governance_telemetry} />
              <OutcomeReporter
                auditId={data.governance_telemetry?.audit_id}
                prompt="What was the final status at chart preparation?"
                options={[
                  { label: 'Confirmed', value: 'Confirmed' },
                  { label: 'RAC', value: 'RAC' },
                  { label: 'Still WL', value: 'WL' },
                ]}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
