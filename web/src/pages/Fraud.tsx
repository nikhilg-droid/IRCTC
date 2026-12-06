import { AnimatePresence, motion } from 'framer-motion'
import { Activity, Bot, Fingerprint, ShieldAlert, ShieldCheck, Siren, UserRound } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DriverBars, GovReceipt, OutcomeReporter } from '../components/Explain'
import { AnimatedNumber, Badge, Button, Card, CardHeader, Empty, ErrorBox, PageHeader, Skeleton, Slider, Toggle, cx } from '../components/ui'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import { ago } from '../lib/format'
import { useDebounced, useLive, usePoll } from '../lib/hooks'

interface Session {
  requests_per_minute: number
  unique_pnr_attempts: number
  failed_captcha_count: number
  payment_attempts: number
  account_age_days: number
  booking_time_hour: number
  ip_risk_score: number
  tatkal_flag: boolean
  is_bulk_booking: boolean
}

const PRESETS: { label: string; icon: typeof Bot; s: Session }[] = [
  { label: 'Regular passenger', icon: UserRound, s: { requests_per_minute: 4, unique_pnr_attempts: 1, failed_captcha_count: 0, payment_attempts: 1, account_age_days: 900, booking_time_hour: 14, ip_risk_score: 0.05, tatkal_flag: false, is_bulk_booking: false } },
  { label: 'Tatkal rush (human)', icon: Activity, s: { requests_per_minute: 18, unique_pnr_attempts: 2, failed_captcha_count: 1, payment_attempts: 2, account_age_days: 400, booking_time_hour: 10, ip_risk_score: 0.12, tatkal_flag: true, is_bulk_booking: false } },
  { label: 'Scalper bot', icon: Bot, s: { requests_per_minute: 95, unique_pnr_attempts: 25, failed_captcha_count: 6, payment_attempts: 5, account_age_days: 3, booking_time_hour: 10, ip_risk_score: 0.85, tatkal_flag: true, is_bulk_booking: true } },
  { label: 'Card testing', icon: Fingerprint, s: { requests_per_minute: 30, unique_pnr_attempts: 3, failed_captcha_count: 2, payment_attempts: 12, account_age_days: 20, booking_time_hour: 3, ip_risk_score: 0.6, tatkal_flag: false, is_bulk_booking: false } },
]

const ACTION: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'saffron'; body: string }> = {
  ALLOW: { label: 'Allow', tone: 'green', body: 'Let the booking continue normally.' },
  STEP_UP_CHALLENGE: { label: 'Step-up challenge', tone: 'amber', body: 'Ask for an OTP or captcha before continuing.' },
  RATE_LIMIT: { label: 'Rate limit', tone: 'saffron', body: 'Slow this session down to human speed.' },
  BLOCK_AND_REPORT: { label: 'Block & report', tone: 'red', body: 'Stop the session and send it for investigation.' },
}

function RiskRing({ score }: { score: number }) {
  const R = 70
  const C = 2 * Math.PI * R
  const color = score >= 75 ? '#f43f5e' : score >= 45 ? '#f59e0b' : score >= 20 ? '#3b6cf6' : '#10b981'
  return (
    <div className="relative mx-auto size-52">
      <svg viewBox="0 0 180 180" className="size-full -rotate-90">
        <circle cx="90" cy="90" r={R} fill="none" stroke="currentColor" className="text-slate-100 dark:text-white/5" strokeWidth="16" />
        <motion.circle cx="90" cy="90" r={R} fill="none" stroke={color} strokeWidth="16" strokeLinecap="round" strokeDasharray={C} animate={{ strokeDashoffset: C * (1 - score / 100) }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-5xl font-extrabold tracking-tight" style={{ color }}>
            <AnimatedNumber value={score} format={(v) => v.toFixed(0)} />
          </div>
          <div className="text-xs font-semibold tracking-wider text-slate-500 uppercase">risk score</div>
        </div>
      </div>
      {score >= 75 && <motion.div className="absolute inset-0 rounded-full border-4 border-rose-500/40" animate={{ scale: [1, 1.08], opacity: [0.8, 0] }} transition={{ repeat: Infinity, duration: 1.4 }} />}
    </div>
  )
}

export default function Fraud() {
  const { staff } = useApp()
  const [s, setS] = useState<Session>(PRESETS[0].s)
  const [sessionId] = useState(() => 'WEB-' + Math.random().toString(36).slice(2, 8).toUpperCase())
  const set = <K extends keyof Session>(k: K, v: Session[K]) => setS((x) => ({ ...x, [k]: v }))

  const body = useMemo(() => ({ ...s, session_id: sessionId, ip_hash: 'ipweb' + sessionId.slice(-4).toLowerCase(), user_id: 'acc_' + sessionId.slice(-4).toLowerCase() }), [s, sessionId])
  const key = useDebounced(JSON.stringify(body), 300)
  const { data, error, loading, reload } = useLive(key, () => api.fraud(body))
  const alerts = usePoll(api.fraudAlerts, 5000)

  const act = data ? ACTION[data.recommended_action] : null

  return (
    <div>
      <PageHeader eyebrow="AI governance · security" title="Fraud & bot shield" subtitle="Every booking session is scored by an XGBoost classifier plus an IsolationForest for novel patterns. Move the session signals and watch the verdict change." />

      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Button key={p.label} size="sm" variant={JSON.stringify(p.s) === JSON.stringify(s) ? 'primary' : 'secondary'} icon={<p.icon className="size-3.5" />} onClick={() => setS(p.s)}>
            {p.label}
          </Button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="space-y-5 p-5 lg:sticky lg:top-24 lg:self-start">
          <Slider label="Requests per minute" value={s.requests_per_minute} min={0} max={150} onChange={(v) => set('requests_per_minute', v)} hint="Humans rarely exceed 20." />
          <Slider label="Distinct PNR lookups" value={s.unique_pnr_attempts} min={0} max={40} onChange={(v) => set('unique_pnr_attempts', v)} />
          <Slider label="Failed captchas" value={s.failed_captcha_count} min={0} max={10} onChange={(v) => set('failed_captcha_count', v)} />
          <Slider label="Payment attempts" value={s.payment_attempts} min={0} max={15} onChange={(v) => set('payment_attempts', v)} />
          <Slider label="Account age" value={s.account_age_days} min={0} max={1500} step={5} onChange={(v) => set('account_age_days', v)} format={(v) => `${v} days`} />
          <Slider label="Hour of booking" value={s.booking_time_hour} min={0} max={23} onChange={(v) => set('booking_time_hour', v)} format={(v) => `${v.toString().padStart(2, '0')}:00`} />
          <Slider label="Network reputation risk" value={s.ip_risk_score} min={0} max={1} step={0.01} onChange={(v) => set('ip_risk_score', v)} format={(v) => v.toFixed(2)} />
          <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-white/5">
            <Toggle checked={s.tatkal_flag} onChange={(v) => set('tatkal_flag', v)} label="During Tatkal window" description="10:00–10:15 surge" />
            <Toggle checked={s.is_bulk_booking} onChange={(v) => set('is_bulk_booking', v)} label="Bulk booking (6+ passengers)" />
          </div>
        </Card>

        <div className="min-w-0 space-y-5">
          {error && <ErrorBox message={error} onRetry={reload} />}
          <div className="grid gap-5 md:grid-cols-[1fr_1.2fr]">
            <Card className={cx('p-6 transition', loading && 'opacity-80')}>
              {data ? (
                <>
                  <RiskRing score={data.fraud_risk_score} />
                  <div className="mt-4 text-center">
                    <Badge tone={data.risk_category === 'Safe' ? 'green' : data.risk_category === 'Suspicious' ? 'amber' : 'red'} className="px-3 py-1 text-sm">
                      {data.risk_category === 'Safe' ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}
                      {data.risk_category}
                    </Badge>
                  </div>
                </>
              ) : (
                <Skeleton className="mx-auto size-52 rounded-full" />
              )}
            </Card>
            <Card className="p-6">
              {data && act ? (
                <>
                  <div className="text-sm text-slate-500">Recommended action</div>
                  <AnimatePresence mode="wait">
                    <motion.div key={data.recommended_action} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                      <div className={cx('mt-1 text-2xl font-extrabold', act.tone === 'green' && 'text-emerald-600 dark:text-emerald-400', act.tone === 'amber' && 'text-amber-600 dark:text-amber-400', act.tone === 'saffron' && 'text-saffron-600 dark:text-saffron-400', act.tone === 'red' && 'text-rose-600 dark:text-rose-400')}>{act.label}</div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">{act.body}</div>
                    </motion.div>
                  </AnimatePresence>
                  <div className="mt-5 space-y-2">
                    {data.investigation_features.map((f) => (
                      <div key={f.feature} className="flex items-start gap-2 text-sm">
                        <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', f.severity === 'Normal' ? 'bg-emerald-500' : f.severity === 'Suspicious' ? 'bg-amber-500' : 'bg-rose-500')} />
                        <span className="text-slate-600 dark:text-slate-300">{f.description}</span>
                      </div>
                    ))}
                  </div>
                  {Boolean(data.incident_dossier.novel_pattern) && (
                    <div className="mt-3">
                      <Badge tone="violet">Novel pattern (IsolationForest)</Badge>
                    </div>
                  )}
                </>
              ) : (
                <Skeleton className="h-48" />
              )}
            </Card>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader title="Evidence" subtitle="What pushes the model towards ‘bot’ (SHAP)" icon={<Fingerprint className="size-4" />} />
              <div className="p-5">
                {data ? (
                  <DriverBars items={data.shap_risk_drivers.map((d) => ({ label: d.feature, value: d.impact, detail: `value ${d.value}` }))} positiveLabel="towards bot" negativeLabel="towards human" invertColors />
                ) : (
                  <Skeleton className="h-48" />
                )}
              </div>
            </Card>
            <Card>
              <CardHeader title="Live alert feed" subtitle="Sessions flagged on this server" icon={<Siren className="size-4" />} right={<span className="text-xs text-slate-400">{alerts.updatedAt ? ago(alerts.updatedAt) : ''}</span>} />
              <div className="scrollbar-thin max-h-80 space-y-2 overflow-y-auto p-5">
                {(alerts.data ?? []).length === 0 && <Empty icon={<ShieldCheck className="size-6" />} title="No alerts yet" body="Try the “Scalper bot” preset." />}
                <AnimatePresence initial={false}>
                  {(alerts.data ?? []).map((a, i) => (
                    <motion.div key={String(a.session_id) + String(a.at) + i} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} className="rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold">{String(a.session_id)}</span>
                        <Badge tone={Number(a.risk_score) >= 75 ? 'red' : 'amber'}>
                          {String(a.category)} · {Number(a.risk_score).toFixed(0)}
                        </Badge>
                      </div>
                      <div className="mt-1 text-xs text-slate-500">{Array.isArray(a.why) ? (a.why as string[]).join(' · ') : ''}</div>
                      <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                        <span>{String(a.action).replaceAll('_', ' ')}</span>
                        <span>{ago(String(a.at))}</span>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </Card>
          </div>

          {staff && data && (
            <div className="space-y-3">
              <GovReceipt badge={data.governance_telemetry} />
              <OutcomeReporter
                auditId={data.governance_telemetry?.audit_id}
                prompt="Investigation verdict for this session (feeds false-positive / false-negative rates)"
                options={[
                  { label: 'Legitimate', value: 'legitimate' },
                  { label: 'Suspicious', value: 'suspicious' },
                  { label: 'Bot', value: 'bot' },
                ]}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
