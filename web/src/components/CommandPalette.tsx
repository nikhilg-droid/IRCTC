import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CornerDownLeft, MapPin, MessageCircle, Search, Sparkles, TrainFront } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { useDebounced } from '../lib/hooks'
import type { Station, TrainLite } from '../lib/types'
import { NAV } from './Layout'
import { cx } from './ui'

interface Item {
  id: string
  group: string
  icon: ReactNode
  title: ReactNode
  sub?: ReactNode
  run: () => void
}

export function CommandPalette() {
  const { paletteOpen, setPaletteOpen, askChat } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const dq = useDebounced(q, 150)
  const [stations, setStations] = useState<Station[]>([])
  const [trains, setTrains] = useState<TrainLite[]>([])
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (paletteOpen) {
      setQ('')
      setActive(0)
      setTimeout(() => input.current?.focus(), 30)
    }
  }, [paletteOpen])

  useEffect(() => {
    if (!paletteOpen || dq.trim().length < 2) {
      setStations([])
      setTrains([])
      return
    }
    let live = true
    Promise.all([api.stations(dq, 4).catch(() => []), api.trains(dq, 4).catch(() => [])]).then(([s, t]) => {
      if (live) {
        setStations(s)
        setTrains(t)
      }
    })
    return () => {
      live = false
    }
  }, [dq, paletteOpen])

  const close = () => setPaletteOpen(false)

  const items = useMemo<Item[]>(() => {
    const t = q.trim().toLowerCase()
    const out: Item[] = []
    NAV.filter((n) => !t || n.label.toLowerCase().includes(t) || n.desc.toLowerCase().includes(t)).forEach((n) =>
      out.push({ id: 'nav' + n.to, group: 'Pages', icon: <n.icon className="size-4" />, title: n.label, sub: n.desc, run: () => nav(n.to) }),
    )
    trains.forEach((tr) => {
      out.push({
        id: 'tr-delay' + tr.number,
        group: 'Trains',
        icon: <TrainFront className="size-4" />,
        title: (
          <>
            <span className="font-mono">{tr.number}</span> {tr.name}
          </>
        ),
        sub: 'Delay forecast',
        run: () => nav(`/delay?train=${tr.number}`),
      })
      out.push({
        id: 'tr-ticket' + tr.number,
        group: 'Trains',
        icon: <TrainFront className="size-4" />,
        title: (
          <>
            <span className="font-mono">{tr.number}</span> {tr.name}
          </>
        ),
        sub: 'Ticket confirmation odds',
        run: () => nav(`/ticket?train=${tr.number}`),
      })
    })
    stations.forEach((s) =>
      out.push({
        id: 'st' + s.code,
        group: 'Stations',
        icon: <MapPin className="size-4" />,
        title: `${s.name} (${s.code})`,
        sub: 'Find trains from here',
        run: () => nav(`/trains?from=${s.code}`),
      }),
    )
    if (t.length > 3) {
      out.push({
        id: 'plan',
        group: 'Ask the AI',
        icon: <Sparkles className="size-4" />,
        title: `Plan: “${q}”`,
        sub: 'Multi-agent travel planner',
        run: () => nav(`/planner?q=${encodeURIComponent(q)}`),
      })
      out.push({
        id: 'chat',
        group: 'Ask the AI',
        icon: <MessageCircle className="size-4" />,
        title: `Ask support: “${q}”`,
        sub: 'Refunds, PNR, rules',
        run: () => askChat(q),
      })
    }
    return out
  }, [q, trains, stations, nav, askChat])

  useEffect(() => setActive(0), [items.length])

  const groups = Array.from(new Set(items.map((i) => i.group)))

  return (
    <AnimatePresence>
      {paletteOpen && (
        <motion.div className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-900/40 px-4 pt-[12vh] backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={close}>
          <motion.div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0e1430]"
            initial={{ scale: 0.96, y: -10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            onMouseDown={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Command palette"
          >
            <div className="flex items-center gap-3 border-b border-slate-200 px-4 dark:border-white/10">
              <Search className="size-5 text-slate-400" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Type a page, train, station — or a question"
                className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') close()
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setActive((a) => Math.min(items.length - 1, a + 1))
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setActive((a) => Math.max(0, a - 1))
                  }
                  if (e.key === 'Enter' && items[active]) {
                    items[active].run()
                    close()
                  }
                }}
              />
              <kbd className="rounded-md border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-white/15">ESC</kbd>
            </div>
            <div className="scrollbar-thin max-h-[55vh] overflow-y-auto p-2">
              {items.length === 0 && <div className="px-3 py-8 text-center text-sm text-slate-500">No matches</div>}
              {groups.map((g) => (
                <div key={g} className="mb-1">
                  <div className="px-3 pt-2 pb-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">{g}</div>
                  {items
                    .map((it, idx) => ({ it, idx }))
                    .filter(({ it }) => it.group === g)
                    .map(({ it, idx }) => (
                      <button
                        key={it.id}
                        onMouseEnter={() => setActive(idx)}
                        onClick={() => {
                          it.run()
                          close()
                        }}
                        className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm', idx === active && 'bg-brand-50 dark:bg-brand-500/15')}
                      >
                        <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-300">{it.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{it.title}</span>
                          {it.sub && <span className="block truncate text-xs text-slate-500">{it.sub}</span>}
                        </span>
                        {idx === active ? <CornerDownLeft className="size-4 text-slate-400" /> : <ArrowRight className="size-4 text-slate-300 dark:text-slate-600" />}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
