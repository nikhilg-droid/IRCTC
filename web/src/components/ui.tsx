import clsx from 'clsx'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

export const cx = clsx

// ── Buttons ──────────────────────────────────────────────────────────────────
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'saffron'
export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: BtnVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55',
        size === 'sm' && 'h-8 px-3 text-sm',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-6 text-base',
        variant === 'primary' &&
          'bg-brand-600 text-white shadow-sm shadow-brand-600/30 hover:bg-brand-700 focus-visible:ring-4 focus-visible:ring-brand-500/30',
        variant === 'saffron' &&
          'bg-saffron-500 text-white shadow-sm shadow-saffron-500/30 hover:bg-saffron-600 focus-visible:ring-4 focus-visible:ring-saffron-400/30',
        variant === 'secondary' &&
          'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10',
        variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
        variant === 'danger' && 'bg-rose-600 text-white hover:bg-rose-700',
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : icon}
      {children}
    </button>
  )
}

// ── Cards & layout bits ──────────────────────────────────────────────────────
export function Card({ className, children, ...rest }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={cx('card', className)}>
      {children}
    </div>
  )
}

export function CardHeader({ title, subtitle, icon, right }: { title: ReactNode; subtitle?: ReactNode; icon?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            {icon}
          </div>
        )}
        <div>
          <h3 className="text-[15px] leading-tight font-semibold">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  )
}

export function PageHeader({ eyebrow, title, subtitle, right }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="mb-1.5 text-xs font-bold tracking-[0.14em] text-saffron-600 uppercase dark:text-saffron-400">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

type BadgeTone = 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'saffron'
export function Badge({ tone = 'slate', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ring-1 ring-inset',
        tone === 'slate' && 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-white/5 dark:text-slate-300 dark:ring-white/10',
        tone === 'green' && 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/25',
        tone === 'amber' && 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/25',
        tone === 'red' && 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/25',
        tone === 'blue' && 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/25',
        tone === 'violet' && 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/25',
        tone === 'saffron' && 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-saffron-500/10 dark:text-saffron-300 dark:ring-saffron-500/25',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-slate-200/70 dark:bg-white/10', className)} />
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
      <span>{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline underline-offset-2">
          Retry
        </button>
      )}
    </div>
  )
}

export function Empty({ icon, title, body }: { icon: ReactNode; title: string; body?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/5">{icon}</div>
      <div className="font-semibold">{title}</div>
      {body && <div className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{body}</div>}
    </div>
  )
}

// ── Inputs ───────────────────────────────────────────────────────────────────
export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{hint}</span>}
    </label>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  size?: 'sm' | 'md'
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-white/5" role="radiogroup">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'relative rounded-lg font-semibold transition',
              size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              active ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-${options.map((x) => x.value).join('')}`}
                className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-white/15"
                transition={{ type: 'spring', stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => ReactNode
  hint?: ReactNode
}) {
  const p = ((value - min) / (max - min)) * 100
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="label mb-0">{label}</span>
        <span className="font-mono text-sm font-semibold text-brand-600 tabular-nums dark:text-brand-300">{format(value)}</span>
      </div>
      <input
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ ['--pct' as string]: `${p}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
      {hint && <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-3 text-left" role="switch" aria-checked={checked}>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="block text-xs text-slate-500 dark:text-slate-400">{description}</span>}
      </span>
      <span className={cx('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-white/15')}>
        <motion.span
          className="absolute top-0.5 size-5 rounded-full bg-white shadow"
          animate={{ left: checked ? 22 : 2 }}
          transition={{ type: 'spring', stiffness: 600, damping: 35 }}
        />
      </span>
    </button>
  )
}

// ── Numbers & meters ─────────────────────────────────────────────────────────
export function AnimatedNumber({ value, format = (v) => v.toFixed(0), className }: { value: number; format?: (v: number) => string; className?: string }) {
  const mv = useMotionValue(value)
  const [text, setText] = useState(format(value))
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.7, ease: [0.22, 1, 0.36, 1] })
    const unsub = mv.on('change', (v) => setText(format(v)))
    return () => {
      c.stop()
      unsub()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return <span className={cx('tabular-nums', className)}>{text}</span>
}

/** Semi-circular gauge, 0..1, animated. */
export function Gauge({
  value,
  label,
  sub,
  color,
  size = 220,
}: {
  value: number
  label: ReactNode
  sub?: ReactNode
  color?: string
  size?: number
}) {
  const v = Math.max(0, Math.min(1, value))
  const mv = useMotionValue(0)
  useEffect(() => {
    const c = animate(mv, v, { duration: 0.9, ease: [0.22, 1, 0.36, 1] })
    return () => c.stop()
  }, [v, mv])
  const R = 80
  const C = Math.PI * R
  const dash = useTransform(mv, (x) => `${x * C} ${C}`)
  const stroke = color ?? (v >= 0.75 ? '#10b981' : v >= 0.45 ? '#f59e0b' : '#f43f5e')
  return (
    <div className="mx-auto" style={{ width: size }}>
      <div className="relative" style={{ height: size * 0.6 }}>
      <svg viewBox="0 0 200 120" className="w-full overflow-visible">
        <defs>
          <linearGradient id="gtrack" x1="0" x2="1">
            <stop offset="0" stopColor="#f43f5e" stopOpacity="0.18" />
            <stop offset="0.5" stopColor="#f59e0b" stopOpacity="0.18" />
            <stop offset="1" stopColor="#10b981" stopOpacity="0.18" />
          </linearGradient>
        </defs>
        <path d="M20 105 A80 80 0 0 1 180 105" fill="none" stroke="url(#gtrack)" strokeWidth="16" strokeLinecap="round" />
        <motion.path
          d="M20 105 A80 80 0 0 1 180 105"
          fill="none"
          stroke={stroke}
          strokeWidth="16"
          strokeLinecap="round"
          style={{ strokeDasharray: dash }}
        />
      </svg>
        <div className="absolute inset-x-0 bottom-0 text-center text-4xl font-extrabold tracking-tight">{label}</div>
      </div>
      {sub && <div className="mt-2 text-center text-sm text-slate-500 dark:text-slate-400">{sub}</div>}
    </div>
  )
}

export function Meter({ value, tone = 'blue', className }: { value: number; tone?: 'blue' | 'green' | 'amber' | 'red' | 'saffron'; className?: string }) {
  const c = {
    blue: 'bg-brand-500',
    green: 'bg-emerald-500',
    amber: 'bg-amber-500',
    red: 'bg-rose-500',
    saffron: 'bg-saffron-500',
  }[tone]
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10', className)}>
      <motion.div
        className={cx('h-full rounded-full', c)}
        initial={{ width: 0 }}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  )
}

export function Stat({ label, value, sub, icon, tone }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode; tone?: 'green' | 'amber' | 'red' }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div
        className={cx(
          'mt-1.5 text-2xl font-extrabold tracking-tight',
          tone === 'green' && 'text-emerald-600 dark:text-emerald-400',
          tone === 'amber' && 'text-amber-600 dark:text-amber-400',
          tone === 'red' && 'text-rose-600 dark:text-rose-400',
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{sub}</div>}
    </div>
  )
}

export function LiveDot({ on = true, tone = 'green' }: { on?: boolean; tone?: 'green' | 'amber' | 'red' }) {
  const c = tone === 'green' ? 'bg-emerald-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-rose-500'
  return (
    <span className="relative inline-flex size-2.5">
      {on && <span className={cx('absolute inline-flex size-full animate-ping rounded-full opacity-60', c)} />}
      <span className={cx('relative inline-flex size-2.5 rounded-full', c)} />
    </span>
  )
}
