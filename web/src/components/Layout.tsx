import { AnimatePresence, motion } from 'framer-motion'
import {
  BadgeIndianRupee,
  Bot,
  Clock4,
  Command,
  Gauge as GaugeIcon,
  Home,
  Menu,
  Moon,
  Route,
  ShieldAlert,
  Sparkles,
  Sun,
  Ticket,
  TrainFront,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { usePoll } from '../lib/hooks'
import { ChatWidget } from './ChatWidget'
import { CommandPalette } from './CommandPalette'
import { LiveDot, Toggle, cx } from './ui'

export const NAV: { to: string; label: string; icon: typeof Home; group: 'Travel' | 'AI Governance'; desc: string }[] = [
  { to: '/', label: 'Home', icon: Home, group: 'Travel', desc: 'Overview and quick search' },
  { to: '/trains', label: 'Find trains', icon: TrainFront, group: 'Travel', desc: 'Ranked trains for your route' },
  { to: '/planner', label: 'AI travel planner', icon: Sparkles, group: 'Travel', desc: 'Plan a trip in plain English' },
  { to: '/ticket', label: 'Ticket confirmation', icon: Ticket, group: 'Travel', desc: 'Will my waitlist confirm?' },
  { to: '/delay', label: 'Delay forecast', icon: Clock4, group: 'Travel', desc: 'How late will my train be?' },
  { to: '/fare', label: 'Fare forecast', icon: BadgeIndianRupee, group: 'Travel', desc: 'When is the cheapest day to book?' },
  { to: '/fraud', label: 'Fraud & bot shield', icon: ShieldAlert, group: 'AI Governance', desc: 'Score a booking session' },
  { to: '/tower', label: 'Control tower', icon: GaugeIcon, group: 'AI Governance', desc: 'Monitor, retrain, approve' },
]

function Brand() {
  return (
    <NavLink to="/" className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-md shadow-brand-600/30">
        <Route className="size-5" />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-extrabold tracking-tight">Railway Buddy</div>
        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">AI travel · governed</div>
      </div>
    </NavLink>
  )
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const groups = ['Travel', 'AI Governance'] as const
  return (
    <nav className="space-y-6">
      {groups.map((g) => (
        <div key={g}>
          <div className="mb-2 px-3 text-[11px] font-bold tracking-[0.12em] text-slate-400 uppercase">{g}</div>
          <ul className="space-y-0.5">
            {NAV.filter((n) => n.group === g).map((n) => (
              <li key={n.to}>
                <NavLink
                  to={n.to}
                  end={n.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cx(
                      'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition',
                      isActive ? 'text-brand-700 dark:text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="nav-active"
                          className="absolute inset-0 rounded-xl bg-brand-50 ring-1 ring-brand-100 dark:bg-brand-500/15 dark:ring-brand-500/20"
                          transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                        />
                      )}
                      <n.icon className="relative size-[18px]" />
                      <span className="relative">{n.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function HealthPill() {
  const { data, error } = usePoll(api.health, 20000)
  const ok = !error && data?.status === 'healthy'
  const llm = (data?.llm as { mode?: string } | undefined)?.mode ?? (data?.llm_mode as string | undefined)
  return (
    <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-xs font-medium dark:border-white/10 dark:bg-white/5" title={error ?? 'API health'}>
      <LiveDot tone={error ? 'red' : ok ? 'green' : 'amber'} on={!error} />
      <span className="hidden sm:inline">{error ? 'API offline' : ok ? 'All systems live' : 'Degraded'}</span>
      {llm && !error && <span className="hidden text-slate-400 md:inline">· LLM: {llm}</span>}
    </div>
  )
}

export function Layout({ children }: { children: ReactNode }) {
  const { dark, toggleDark, staff, setStaff, setPaletteOpen } = useApp()
  const [mobile, setMobile] = useState(false)
  const loc = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [loc.pathname])

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [setPaletteOpen])

  const sidebarFooter = (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
      <Toggle checked={staff} onChange={setStaff} label="Staff & reviewer view" description="Show models, SHAP, receipts" />
    </div>
  )

  return (
    <div className="app-bg min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white/70 px-4 py-5 backdrop-blur-xl lg:flex dark:border-white/10 dark:bg-[#0a0f22]/70">
        <Brand />
        <div className="scrollbar-thin mt-8 flex-1 overflow-y-auto">
          <NavList />
        </div>
        {sidebarFooter}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobile && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobile(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-white px-4 py-5 shadow-2xl lg:hidden dark:bg-[#0a0f22]"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 400, damping: 40 }}
            >
              <div className="flex items-center justify-between">
                <Brand />
                <button onClick={() => setMobile(false)} aria-label="Close menu" className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-white/10">
                  <X className="size-5" />
                </button>
              </div>
              <div className="mt-8 flex-1 overflow-y-auto">
                <NavList onNavigate={() => setMobile(false)} />
              </div>
              {sidebarFooter}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white/70 px-4 backdrop-blur-xl sm:px-6 dark:border-white/10 dark:bg-[#080c1c]/70">
          <button onClick={() => setMobile(true)} className="rounded-lg p-2 hover:bg-slate-100 lg:hidden dark:hover:bg-white/10" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-slate-200 bg-white/80 px-3.5 text-sm text-slate-400 transition hover:border-slate-300 sm:max-w-md dark:border-white/10 dark:bg-white/5 dark:hover:border-white/20"
          >
            <Command className="size-4" />
            <span className="truncate">Search pages, stations, or ask a question…</span>
            <kbd className="ml-auto hidden rounded-md border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] sm:inline dark:border-white/15">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <HealthPill />
            {staff && (
              <span className="hidden items-center gap-1 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700 md:inline-flex dark:bg-violet-500/15 dark:text-violet-300">
                <Bot className="size-3.5" /> Staff view
              </span>
            )}
            <button onClick={toggleDark} className="grid size-10 place-items-center rounded-xl hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Toggle dark mode">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={dark ? 'm' : 's'} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
                  {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div key={loc.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <ChatWidget />
      <CommandPalette />
    </div>
  )
}
