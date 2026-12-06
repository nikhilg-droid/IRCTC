import { AnimatePresence, motion } from 'framer-motion'
import { BookOpen, MessageCircle, RotateCcw, Send, ShieldCheck, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'
import { useApp } from '../lib/app-state'
import type { SupportResponse } from '../lib/types'
import { StarRating } from './Explain'
import { Badge, cx } from './ui'

interface Msg {
  id: string
  role: 'user' | 'bot'
  text: string
  res?: SupportResponse
  error?: boolean
}

const QUICK = [
  'What is the status of PNR0000042?',
  'How do I cancel a Tatkal ticket and get a refund?',
  'When is the chart prepared?',
  'Suggest trains from Delhi to Mumbai',
  'What is the luggage allowance in 3A?',
]

const SESSION = (() => {
  let s = sessionStorage.getItem('rb-chat-session')
  if (!s) {
    s = 'web-' + Math.random().toString(36).slice(2, 10)
    sessionStorage.setItem('rb-chat-session', s)
  }
  return s
})()

const loadHistory = (): Msg[] => {
  try {
    return JSON.parse(sessionStorage.getItem('rb-chat') ?? '[]')
  } catch {
    return []
  }
}

/** Renders **bold** and line breaks from the assistant's plain-text answers. */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split('\n').map((line, i) => (
        <p key={i} className={cx(i > 0 && 'mt-1.5')}>
          {line.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
            part.startsWith('**') && part.endsWith('**') ? <strong key={j}>{part.slice(2, -2)}</strong> : <span key={j}>{part}</span>,
          )}
        </p>
      ))}
    </>
  )
}

function BotMessage({ m, staff }: { m: Msg; staff: boolean }) {
  const [showSrc, setShowSrc] = useState(false)
  const { toast } = useApp()
  const r = m.res
  return (
    <div className="max-w-[88%]">
      <div className={cx('rounded-2xl rounded-tl-md px-3.5 py-2.5 text-sm leading-relaxed', m.error ? 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200' : 'bg-slate-100 dark:bg-white/[0.06]')}>
        <RichText text={m.text} />
      </div>
      {r && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 px-1">
          {staff && (
            <Badge tone={r.hallucination_flag ? 'red' : r.faithfulness_score >= 0.8 ? 'green' : 'amber'}>
              <ShieldCheck className="size-3" /> grounded {(r.faithfulness_score * 100).toFixed(0)}%
            </Badge>
          )}
          {staff && r.answered_by && <Badge tone="slate">{r.answered_by}</Badge>}
          {r.escalation_recommended && <Badge tone="saffron">Escalate to Rail Madad 139</Badge>}
          {r.retrieved_contexts.length > 0 && (
            <button onClick={() => setShowSrc((s) => !s)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline dark:text-brand-300">
              <BookOpen className="size-3" /> {showSrc ? 'Hide' : 'Show'} sources ({r.retrieved_contexts.length})
            </button>
          )}
          <span className="ml-auto">
            <StarRating
              onRate={(n) => {
                const id = r.governance_telemetry?.audit_id
                if (id)
                  api
                    .outcome(id, n)
                    .then(() => toast('Thanks for the rating', { tone: 'success', body: 'It feeds the assistant’s CSAT score.' }))
                    .catch(() => toast('Rating not saved', { tone: 'error' }))
              }}
            />
          </span>
        </div>
      )}
      <AnimatePresence>
        {showSrc && r && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 space-y-1.5">
              {r.retrieved_contexts.map((c) => (
                <div key={c.chunk_id} className="rounded-xl border border-slate-200 p-2.5 text-xs dark:border-white/10">
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span className="truncate">{c.source_file}</span>
                    <span className="font-mono text-slate-400">{(c.similarity_score * 100).toFixed(0)}%</span>
                  </div>
                  <div className="mt-1 line-clamp-3 text-slate-500 dark:text-slate-400">{c.text}</div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function ChatWidget() {
  const { chatOpen, setChatOpen, pendingChat, clearPendingChat, staff } = useApp()
  const [msgs, setMsgs] = useState<Msg[]>(loadHistory)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    sessionStorage.setItem('rb-chat', JSON.stringify(msgs.slice(-40)))
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })
  }, [msgs, busy])

  useEffect(() => {
    if (chatOpen) setTimeout(() => inputRef.current?.focus(), 200)
  }, [chatOpen])

  const send = async (q: string) => {
    const query = q.trim()
    if (!query || busy) return
    setText('')
    setMsgs((m) => [...m, { id: crypto.randomUUID(), role: 'user', text: query }])
    setBusy(true)
    try {
      const res = await api.support({ query, session_id: SESSION, user_id: 'web_passenger' })
      setMsgs((m) => [...m, { id: crypto.randomUUID(), role: 'bot', text: res.response, res }])
    } catch (e) {
      setMsgs((m) => [...m, { id: crypto.randomUUID(), role: 'bot', text: (e as Error).message, error: true }])
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (pendingChat) {
      send(pendingChat)
      clearPendingChat()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingChat])

  return (
    <>
      <motion.button
        onClick={() => setChatOpen(!chatOpen)}
        className="fixed right-5 bottom-5 z-[60] grid size-14 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-xl shadow-brand-700/40"
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        aria-label={chatOpen ? 'Close support chat' : 'Open support chat'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={chatOpen ? 'x' : 'c'} initial={{ rotate: -90, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} exit={{ rotate: 90, scale: 0.6 }} transition={{ duration: 0.15 }}>
            {chatOpen ? <X className="size-6" /> : <MessageCircle className="size-6" />}
          </motion.span>
        </AnimatePresence>
        {!chatOpen && msgs.length === 0 && <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-white bg-saffron-500 dark:border-[#080c1c]" />}
      </motion.button>

      <AnimatePresence>
        {chatOpen && (
          <motion.div
            className="fixed right-5 bottom-24 z-[60] flex h-[min(620px,calc(100vh-8rem))] w-[min(410px,calc(100vw-2.5rem))] origin-bottom-right flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0c1129]"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            role="dialog"
            aria-label="Support chat"
          >
            <div className="flex items-center gap-3 bg-gradient-to-r from-brand-600 to-brand-800 px-4 py-3.5 text-white">
              <div className="grid size-9 place-items-center rounded-full bg-white/15">
                <Sparkles className="size-5" />
              </div>
              <div className="flex-1">
                <div className="font-semibold">Railway Buddy support</div>
                <div className="text-xs text-white/75">PNR · refunds · rules · trains — answers cite sources</div>
              </div>
              {msgs.length > 0 && (
                <button onClick={() => setMsgs([])} className="rounded-lg p-1.5 hover:bg-white/15" aria-label="Clear conversation" title="New conversation">
                  <RotateCcw className="size-4" />
                </button>
              )}
            </div>

            <div ref={scroller} className="scrollbar-thin flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {msgs.length === 0 && (
                <div className="py-4 text-center">
                  <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                    <MessageCircle className="size-6" />
                  </div>
                  <div className="font-semibold">Namaste! How can I help?</div>
                  <div className="mt-1 text-sm text-slate-500">Try one of these:</div>
                  <div className="mt-4 flex flex-col gap-2">
                    {QUICK.map((q) => (
                      <button key={q} onClick={() => send(q)} className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm transition hover:border-brand-300 hover:bg-brand-50 dark:border-white/10 dark:hover:bg-brand-500/10">
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {m.role === 'user' ? (
                    <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-brand-600 px-3.5 py-2.5 text-sm text-white">{m.text}</div>
                  ) : (
                    <BotMessage m={m} staff={staff} />
                  )}
                </motion.div>
              ))}
              {busy && (
                <div className="flex gap-1 rounded-2xl rounded-tl-md bg-slate-100 px-4 py-3.5 dark:bg-white/[0.06]" style={{ width: 64 }}>
                  {[0, 1, 2].map((i) => (
                    <motion.span key={i} className="size-1.5 rounded-full bg-slate-400" animate={{ y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 0.8, delay: i * 0.15 }} />
                  ))}
                </div>
              )}
            </div>

            <form
              className="flex items-end gap-2 border-t border-slate-200 p-3 dark:border-white/10"
              onSubmit={(e) => {
                e.preventDefault()
                send(text)
              }}
            >
              <textarea
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    send(text)
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder="Ask in English…"
                className="input max-h-28 min-h-11 resize-none py-2.5"
              />
              <button type="submit" disabled={!text.trim() || busy} className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-700 disabled:opacity-40" aria-label="Send">
                <Send className="size-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
