import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocalStorage } from './hooks'

type Tone = 'success' | 'error' | 'info'
interface Toast {
  id: number
  tone: Tone
  title: string
  body?: string
}

interface AppState {
  dark: boolean
  toggleDark: () => void
  staff: boolean
  setStaff: (v: boolean) => void
  toast: (title: string, opts?: { tone?: Tone; body?: string }) => void
  chatOpen: boolean
  setChatOpen: (v: boolean) => void
  askChat: (q: string) => void
  pendingChat: string | null
  clearPendingChat: () => void
  paletteOpen: boolean
  setPaletteOpen: (v: boolean) => void
}

const Ctx = createContext<AppState | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const [staff, setStaff] = useLocalStorage('rb-staff-view', new URLSearchParams(location.search).get('view') === 'staff')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [chatOpen, setChatOpen] = useState(false)
  const [pendingChat, setPendingChat] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('rb-theme', dark ? 'dark' : 'light')
  }, [dark])

  const toast = useCallback((title: string, opts?: { tone?: Tone; body?: string }) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, title, tone: opts?.tone ?? 'info', body: opts?.body }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])

  const askChat = useCallback((q: string) => {
    setPendingChat(q)
    setChatOpen(true)
  }, [])

  const value = useMemo<AppState>(
    () => ({
      dark,
      toggleDark: () => setDark((d) => !d),
      staff,
      setStaff,
      toast,
      chatOpen,
      setChatOpen,
      askChat,
      pendingChat,
      clearPendingChat: () => setPendingChat(null),
      paletteOpen,
      setPaletteOpen,
    }),
    [dark, staff, setStaff, toast, chatOpen, askChat, pendingChat, paletteOpen],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[100] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className="card pointer-events-auto flex items-start gap-3 p-3.5 shadow-lg"
              role="status"
            >
              {t.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-500" />
              ) : t.tone === 'error' ? (
                <TriangleAlert className="mt-0.5 size-5 shrink-0 text-rose-500" />
              ) : (
                <Info className="mt-0.5 size-5 shrink-0 text-brand-500" />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{t.title}</div>
                {t.body && <div className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{t.body}</div>}
              </div>
              <button
                aria-label="Dismiss"
                onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="size-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useApp outside AppProvider')
  return c
}
