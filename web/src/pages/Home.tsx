import { motion } from 'framer-motion'
import {
  ArrowLeftRight,
  ArrowRight,
  BadgeIndianRupee,
  CalendarDays,
  Clock4,
  Gauge as GaugeIcon,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  TrainFront,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IndiaMap } from '../components/IndiaMap'
import { StationPicker } from '../components/Pickers'
import { AnimatedNumber, Button, LiveDot, cx } from '../components/ui'
import { api } from '../lib/api'
import { addDays, isoDate } from '../lib/format'
import { usePoll } from '../lib/hooks'
import type { TrainRoute } from '../lib/types'

const SHOWCASE = ['12951', '12301', '12627', '12002', '22691']

const SERVICES = [
  { to: '/planner', icon: Sparkles, title: 'AI travel planner', body: 'Describe your trip in plain English. Seven agents search, price and check it — you approve before anything is booked.', tone: 'from-violet-500 to-brand-600' },
  { to: '/ticket', icon: Ticket, title: 'Will my waitlist confirm?', body: 'Drag the waitlist slider and watch the confirmation odds and likely berth update live.', tone: 'from-emerald-500 to-teal-600' },
  { to: '/delay', icon: Clock4, title: 'Delay forecast', body: 'Arrival delay with an 80 % range, live weather, station congestion and faster alternatives.', tone: 'from-amber-500 to-orange-600' },
  { to: '/fare', icon: BadgeIndianRupee, title: 'Fare forecast', body: 'See how the fare moves day by day until departure and the cheapest day to book.', tone: 'from-saffron-400 to-rose-500' },
  { to: '/trains', icon: TrainFront, title: 'Smart train search', body: 'Every train that halts at both stations, ranked for you — with the reasons shown.', tone: 'from-brand-500 to-cyan-500' },
  { to: '/fraud', icon: ShieldAlert, title: 'Fraud & bot shield', body: 'Explainable risk scoring that keeps Tatkal fair for real passengers.', tone: 'from-rose-500 to-fuchsia-600' },
]

function QuickSearch() {
  const nav = useNavigate()
  const [from, setFrom] = useState({ code: 'NDLS', name: 'New Delhi' })
  const [to, setTo] = useState({ code: 'BCT', name: 'Mumbai Central' })
  const [date, setDate] = useState(isoDate(addDays(new Date(), 7)))
  const swap = () => {
    setFrom(to)
    setTo(from)
  }
  return (
    <form
      className="card relative z-10 p-4 shadow-xl shadow-brand-900/5 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault()
        nav(`/trains?from=${from.code}&to=${to.code}&date=${date}`)
      }}
    >
      <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr_180px_auto]">
        <StationPicker label="From" value={from.code} name={from.name} onChange={(s) => setFrom({ code: s.code, name: s.name })} />
        <motion.button
          type="button"
          onClick={swap}
          whileTap={{ rotate: 180 }}
          className="mx-auto mb-0.5 grid size-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:text-brand-600 dark:border-white/10 dark:bg-white/5"
          aria-label="Swap stations"
        >
          <ArrowLeftRight className="size-4" />
        </motion.button>
        <StationPicker label="To" value={to.code} name={to.name} onChange={(s) => setTo({ code: s.code, name: s.name })} />
        <label className="block">
          <span className="label">Date</span>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input type="date" className="input pl-9" value={date} min={isoDate(new Date())} onChange={(e) => setDate(e.target.value)} />
          </div>
        </label>
        <Button type="submit" size="lg" icon={<Search className="size-4" />} className="h-11">
          Search
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {[
          ['NDLS', 'New Delhi', 'HWH', 'Howrah Jn'],
          ['PUNE', 'Pune Jn', 'SBC', 'KSR Bengaluru'],
          ['MAS', 'Chennai Central', 'SC', 'Secunderabad Jn'],
        ].map(([a, an, b, bn]) => (
          <button
            key={a + b}
            type="button"
            onClick={() => {
              setFrom({ code: a, name: an })
              setTo({ code: b, name: bn })
            }}
            className="rounded-full border border-slate-200 px-2.5 py-1 font-medium text-slate-600 transition hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:text-slate-300"
          >
            {a} → {b}
          </button>
        ))}
      </div>
    </form>
  )
}

function LiveStrip() {
  const { data } = usePoll(api.dashboard, 15000)
  const h = data?.platform_health
  const items = [
    { label: 'Governance score', value: data?.governance_score ?? 0, fmt: (v: number) => v.toFixed(0), suffix: '/100' },
    { label: 'Predictions served', value: h?.total_requests ?? 0, fmt: (v: number) => Math.round(v).toLocaleString('en-IN') },
    { label: 'Open incidents', value: data?.rca_summary.open_incidents ?? 0, fmt: (v: number) => v.toFixed(0) },
    { label: 'Governance cycles', value: data?.cycles_completed ?? 0, fmt: (v: number) => v.toFixed(0) },
  ]
  return (
    <div className="card grid grid-cols-2 divide-slate-200 md:grid-cols-4 md:divide-x dark:divide-white/10">
      {items.map((it) => (
        <div key={it.label} className="px-5 py-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {it.label === 'Governance score' && <LiveDot />}
            {it.label}
          </div>
          <div className="mt-1 text-2xl font-extrabold tracking-tight">
            <AnimatedNumber value={it.value} format={it.fmt} />
            {it.suffix && <span className="text-base font-semibold text-slate-400">{it.suffix}</span>}
          </div>
        </div>
      ))}
    </div>
  )
}

export default function Home() {
  const [routeIdx, setRouteIdx] = useState(0)
  const [route, setRoute] = useState<TrainRoute | null>(null)

  useEffect(() => {
    let live = true
    api
      .route(SHOWCASE[routeIdx % SHOWCASE.length])
      .then((r) => live && setRoute(r))
      .catch(() => {})
    const t = setTimeout(() => setRouteIdx((i) => i + 1), 9000)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [routeIdx])

  return (
    <div className="space-y-8">
      <section className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
            <ShieldCheck className="size-3.5" /> 7 AI services · every answer audited
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl">
            Smarter train travel,
            <br />
            <span className="bg-gradient-to-r from-brand-600 via-violet-500 to-saffron-500 bg-clip-text text-transparent">explained by AI.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-4 max-w-xl text-lg text-slate-600 dark:text-slate-400">
            Know if your waitlist will confirm, how late your train will be, and the cheapest day to book — with the reasons, not just a number.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="mt-6 flex flex-wrap gap-3">
            <Link to="/planner">
              <Button size="lg" icon={<Sparkles className="size-4" />}>
                Plan a trip with AI
              </Button>
            </Link>
            <Link to="/tower">
              <Button size="lg" variant="secondary" icon={<GaugeIcon className="size-4" />}>
                Open control tower
              </Button>
            </Link>
          </motion.div>
        </div>

        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }} className="card relative mx-auto w-full max-w-md p-4">
          <div className="flex items-center justify-between px-1 pb-2 text-xs">
            <span className="font-semibold text-slate-500">Real timetable · {route ? `${route.halts.length} halts` : 'loading'}</span>
            <div className="flex gap-1">
              {SHOWCASE.map((n, i) => (
                <button key={n} onClick={() => setRouteIdx(i)} aria-label={`Show train ${n}`} className={cx('h-1.5 rounded-full transition-all', i === routeIdx % SHOWCASE.length ? 'w-5 bg-brand-500' : 'w-1.5 bg-slate-300 dark:bg-white/20')} />
              ))}
            </div>
          </div>
          <IndiaMap className="aspect-[300/330] w-full" route={route?.halts.map((h) => ({ code: h.code, name: h.name, lat: h.lat ?? NaN, lon: h.lon ?? NaN, label: h.arrival ?? h.departure ?? '' })) ?? []} />
          {route && (
            <motion.div key={route.number} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="absolute right-4 bottom-4 left-4 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-[#0e1430]/90">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="rounded-md bg-brand-600 px-1.5 py-0.5 font-mono text-xs text-white">{route.number}</span>
                <span className="truncate">{route.name}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {route.source} → {route.destination}
                </span>
                <Link to={`/delay?train=${route.number}`} className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline dark:text-brand-300">
                  Delay forecast <ArrowRight className="size-3" />
                </Link>
              </div>
            </motion.div>
          )}
        </motion.div>
      </section>

      <QuickSearch />

      <LiveStrip />

      <section>
        <h2 className="mb-4 text-lg font-bold">Everything you can do</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <motion.div key={s.to} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <Link to={s.to} className="card group block h-full p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className={cx('mb-4 grid size-11 place-items-center rounded-xl bg-gradient-to-br text-white shadow-md', s.tone)}>
                  <s.icon className="size-5" />
                </div>
                <div className="flex items-center justify-between font-semibold">
                  {s.title}
                  <ArrowRight className="size-4 -translate-x-1 text-slate-400 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                </div>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{s.body}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  )
}
