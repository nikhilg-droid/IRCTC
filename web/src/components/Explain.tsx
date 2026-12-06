import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, ChevronDown, Fingerprint, ShieldCheck, Star, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import type { GovBadge } from '../lib/types'
import { Badge, Button, cx } from './ui'

/** Horizontal diverging bars for SHAP-style contributions. */
export function DriverBars({
  items,
  positiveLabel = 'raises',
  negativeLabel = 'lowers',
  format = (v: number) => v.toFixed(2),
  invertColors = false,
}: {
  items: { label: string; value: number; detail?: ReactNode }[]
  positiveLabel?: string
  negativeLabel?: string
  format?: (v: number) => string
  /** true when a positive value is bad (e.g. adds delay, adds risk) */
  invertColors?: boolean
}) {
  const max = Math.max(1e-9, ...items.map((i) => Math.abs(i.value)))
  return (
    <div className="space-y-2.5">
      {items.map((it, i) => {
        const pos = it.value >= 0
        const good = invertColors ? !pos : pos
        const w = (Math.abs(it.value) / max) * 50
        return (
          <div key={it.label + i} className="group">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-medium">{it.label}</span>
              <span className={cx('font-mono text-xs font-semibold tabular-nums', good ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400')}>
                {pos ? '+' : ''}
                {format(it.value)}
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-slate-100 dark:bg-white/5">
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-300 dark:bg-white/20" />
              <motion.div
                className={cx('absolute top-0 h-2 rounded-full', good ? 'bg-emerald-500' : 'bg-rose-500')}
                initial={{ width: 0, left: '50%' }}
                animate={{ width: `${w}%`, left: pos ? '50%' : `${50 - w}%` }}
                transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            {it.detail && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{it.detail}</div>}
          </div>
        )
      })}
      <div className="flex justify-between pt-1 text-[11px] text-slate-400">
        <span>← {negativeLabel}</span>
        <span>{positiveLabel} →</span>
      </div>
    </div>
  )
}

/** "Governance receipt" shown under each AI answer in staff view. */
export function GovReceipt({ badge }: { badge?: GovBadge | null }) {
  const [open, setOpen] = useState(false)
  if (!badge) return null
  const flags = [badge.drift_flag && 'drift', badge.bias_flag && 'bias', badge.hallucination_flag && 'hallucination'].filter(Boolean) as string[]
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 text-sm dark:border-white/15 dark:bg-white/[0.02]">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left">
        <ShieldCheck className="size-4 text-brand-500" />
        <span className="font-semibold">Governance receipt</span>
        <span className="font-mono text-xs text-slate-500">{badge.audit_id}</span>
        <span className="ml-auto flex items-center gap-1.5">
          {flags.length ? (
            flags.map((f) => (
              <Badge key={f} tone="amber">
                {f}
              </Badge>
            ))
          ) : (
            <Badge tone="green">
              <CheckCircle2 className="size-3" /> clean
            </Badge>
          )}
          <ChevronDown className={cx('size-4 transition', open && 'rotate-180')} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-3.5 pb-3 text-xs sm:grid-cols-4">
              <Kv k="Module" v={badge.module} />
              <Kv k="Latency" v={`${badge.latency_ms.toFixed(0)} ms`} />
              <Kv k="Engine" v={badge.llm_mode} />
              <Kv k="Schema" v={badge.schema_valid ? 'valid' : 'violations'} />
              <Kv k="Confidence" v={badge.confidence_score == null ? '—' : `${(badge.confidence_score * 100).toFixed(0)}%`} />
              <Kv k="Drift" v={badge.drift_flag ? 'flagged' : 'none'} />
              <Kv k="Bias" v={badge.bias_flag ? 'flagged' : 'none'} />
              <Kv k="Logged" v={new Date(badge.timestamp).toLocaleTimeString()} />
            </dl>
            <p className="flex items-center gap-1.5 px-3.5 pb-3 text-xs text-slate-500">
              <Fingerprint className="size-3.5" /> Stored in the hash-chained audit trail. Report the real outcome below to feed live accuracy.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Kv({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div>
      <dt className="text-slate-400">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  )
}

/** Closes the feedback loop: sends the real outcome of a prediction to /governance/outcomes. */
export function OutcomeReporter({
  auditId,
  prompt,
  options,
  numeric,
}: {
  auditId?: string
  prompt: string
  options?: { label: string; value: unknown }[]
  numeric?: { placeholder: string; unit?: string }
}) {
  const { toast } = useApp()
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [n, setN] = useState('')
  if (!auditId) return null
  const send = async (actual: unknown) => {
    setBusy(true)
    try {
      await api.outcome(auditId, actual)
      setSent(true)
      toast('Outcome recorded', { tone: 'success', body: 'It now counts towards this model’s live accuracy.' })
    } catch (e) {
      toast('Could not record outcome', { tone: 'error', body: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }
  if (sent)
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
        <CheckCircle2 className="size-4" /> Thanks — outcome recorded against {auditId}.
      </div>
    )
  return (
    <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-sm dark:bg-white/[0.03]">
      <div className="mb-2 flex items-center gap-1.5 font-medium">
        <TriangleAlert className="size-4 text-saffron-500" /> {prompt}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {options?.map((o) => (
          <Button key={o.label} size="sm" variant="secondary" disabled={busy} onClick={() => send(o.value)}>
            {o.label}
          </Button>
        ))}
        {numeric && (
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (n !== '') send(Number(n))
            }}
          >
            <input className="input h-8 w-28" type="number" placeholder={numeric.placeholder} value={n} onChange={(e) => setN(e.target.value)} />
            {numeric.unit && <span className="text-xs text-slate-500">{numeric.unit}</span>}
            <Button size="sm" variant="secondary" type="submit" disabled={busy || n === ''}>
              Report
            </Button>
          </form>
        )}
      </div>
    </div>
  )
}

export function StarRating({ onRate }: { onRate: (n: number) => void }) {
  const [hover, setHover] = useState(0)
  const [val, setVal] = useState(0)
  return (
    <div className="flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          aria-label={`${i} star${i > 1 ? 's' : ''}`}
          disabled={val > 0}
          onMouseEnter={() => setHover(i)}
          onClick={() => {
            setVal(i)
            onRate(i)
          }}
        >
          <Star className={cx('size-4 transition', (hover || val) >= i ? 'fill-saffron-400 text-saffron-400' : 'text-slate-300 dark:text-slate-600')} />
        </button>
      ))}
    </div>
  )
}
