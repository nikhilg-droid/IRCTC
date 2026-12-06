import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export interface AsyncState<T> {
  data: T | null
  error: string | null
  loading: boolean
}

/**
 * Run `fn` whenever `key` changes (key = JSON of the inputs). Stale responses are dropped, so a fast-moving
 * slider never shows an older answer after a newer one. Pass key = null to skip.
 */
export function useLive<T>(key: string | null, fn: () => Promise<T>): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({ data: null, error: null, loading: false })
  const seq = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (key === null) return
    const id = ++seq.current
    setState((s) => ({ ...s, loading: true, error: null }))
    fnRef
      .current()
      .then((data) => id === seq.current && setState({ data, error: null, loading: false }))
      .catch((e: unknown) => {
        if (id !== seq.current) return
        const msg = e instanceof ApiError || e instanceof Error ? e.message : 'Something went wrong'
        setState((s) => ({ ...s, error: msg, loading: false }))
      })
  }, [key, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { ...state, reload }
}

/** Poll `fn` every `ms` while the tab is visible. */
export function usePoll<T>(fn: () => Promise<T>, ms: number, enabled = true) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const run = useCallback(async () => {
    try {
      const d = await fnRef.current()
      setData(d)
      setError(null)
      setUpdatedAt(Date.now())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    run()
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') run()
    }, ms)
    return () => clearInterval(t)
  }, [ms, enabled, run])

  return { data, error, updatedAt, refresh: run }
}

export function useLocalStorage<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* storage full or blocked */
    }
  }, [key, v])
  return [v, setV] as const
}
