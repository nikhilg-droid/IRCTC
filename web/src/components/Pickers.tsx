import { AnimatePresence, motion } from 'framer-motion'
import { MapPin, Search, TrainFront } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import type { Station, TrainLite } from '../lib/types'
import { cx } from './ui'

interface ComboProps<T> {
  label: string
  placeholder: string
  value: string
  display: string
  onSelect: (item: T) => void
  search: (q: string) => Promise<T[]>
  itemKey: (t: T) => string
  renderItem: (t: T) => ReactNode
  icon: ReactNode
  autoFocus?: boolean
}

function Combo<T>({ label, placeholder, value, display, onSelect, search, itemKey, renderItem, icon, autoFocus }: ComboProps<T>) {
  const [q, setQ] = useState(display)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<T[]>([])
  const [active, setActive] = useState(0)
  const dq = useDebounced(q, 160)
  const id = useId()
  const wrap = useRef<HTMLDivElement>(null)
  const searchRef = useRef(search)
  searchRef.current = search

  useEffect(() => setQ(display), [display, value])

  useEffect(() => {
    if (!open) return
    let live = true
    searchRef
      .current(dq === display ? '' : dq)
      .then((r) => {
        if (live) {
          setItems(r)
          setActive(0)
        }
      })
      .catch(() => live && setItems([]))
    return () => {
      live = false
    }
  }, [dq, open, display])

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) {
        setOpen(false)
        setQ(display)
      }
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [display])

  const choose = (t: T) => {
    onSelect(t)
    setOpen(false)
  }

  return (
    <div ref={wrap} className="relative">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">{icon}</span>
        <input
          id={id}
          autoFocus={autoFocus}
          className="input pl-9"
          placeholder={placeholder}
          value={q}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          onFocus={(e) => {
            setOpen(true)
            e.target.select()
          }}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(items.length - 1, a + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(0, a - 1))
            } else if (e.key === 'Enter' && open && items[active]) {
              e.preventDefault()
              choose(items[active])
            } else if (e.key === 'Escape') {
              setOpen(false)
              setQ(display)
            }
          }}
        />
      </div>
      <AnimatePresence>
        {open && items.length > 0 && (
          <motion.ul
            id={`${id}-list`}
            role="listbox"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="card scrollbar-thin absolute z-40 mt-1.5 max-h-80 w-full min-w-[280px] overflow-auto p-1.5 shadow-xl dark:bg-[#11172e]"
          >
            {items.map((t, i) => (
              <li
                key={itemKey(t)}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault()
                  choose(t)
                }}
                className={cx(
                  'cursor-pointer rounded-lg px-2.5 py-2 text-sm',
                  i === active ? 'bg-brand-50 dark:bg-brand-500/15' : '',
                )}
              >
                {renderItem(t)}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

export function StationPicker({
  label,
  value,
  name,
  onChange,
  autoFocus,
}: {
  label: string
  value: string
  name?: string
  onChange: (s: Station) => void
  autoFocus?: boolean
}) {
  const display = value ? `${name ?? value} (${value})` : ''
  return (
    <Combo<Station>
      label={label}
      placeholder="City, station or code"
      value={value}
      display={display}
      onSelect={onChange}
      search={(q) => api.stations(q, 8)}
      itemKey={(s) => s.code}
      icon={<MapPin className="size-4" />}
      autoFocus={autoFocus}
      renderItem={(s) => (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate font-medium">{s.name}</div>
            <div className="truncate text-xs text-slate-500 dark:text-slate-400">
              {[s.state, s.zone && `${s.zone} zone`].filter(Boolean).join(' · ')}
            </div>
          </div>
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold dark:bg-white/10">{s.code}</span>
        </div>
      )}
    />
  )
}

export function TrainPicker({ label, value, name, onChange }: { label: string; value: string; name?: string; onChange: (t: TrainLite) => void }) {
  const display = value ? `${value}${name ? ' · ' + name : ''}` : ''
  return (
    <Combo<TrainLite>
      label={label}
      placeholder="Train number or name"
      value={value}
      display={display}
      onSelect={onChange}
      search={(q) => api.trains(q, 10)}
      itemKey={(t) => t.number}
      icon={<TrainFront className="size-4" />}
      renderItem={(t) => (
        <div className="flex items-center gap-3">
          <span className="rounded-md bg-brand-50 px-1.5 py-0.5 font-mono text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            {t.number}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{t.name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t.source} {t.departure} → {t.destination} {t.arrival} · {t.classes.join(' ')}
            </div>
          </div>
        </div>
      )}
    />
  )
}

export function SearchIcon() {
  return <Search className="size-4" />
}
