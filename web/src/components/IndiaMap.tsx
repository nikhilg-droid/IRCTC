import { motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

type Pt = { code: string; name?: string; lat: number; lon: number; label?: string }

let cache: Promise<[string, number, number, number][]> | null = null
const loadStations = () => {
  if (!cache) cache = api.stationMap().then((r) => r.rows).catch(() => {
    cache = null
    return []
  })
  return cache
}

const W = 300
const H = 330
const LON0 = 67.5
const LON1 = 97.8
const LAT0 = 6.5
const LAT1 = 37.2
const project = (lat: number, lon: number): [number, number] => [
  ((lon - LON0) / (LON1 - LON0)) * W,
  ((LAT1 - lat) / (LAT1 - LAT0)) * H,
]

/**
 * India drawn from ~2,700 real station coordinates (no map tiles, works offline). Optionally highlights a
 * route and animates a train along it.
 */
export function IndiaMap({
  route = [],
  highlight = [],
  animateTrain = true,
  className,
}: {
  route?: Pt[]
  highlight?: Pt[]
  animateTrain?: boolean
  className?: string
}) {
  const [rows, setRows] = useState<[string, number, number, number][]>([])
  const [hover, setHover] = useState<Pt | null>(null)
  useEffect(() => {
    loadStations().then(setRows)
  }, [])

  const dots = useMemo(
    () =>
      rows.map(([code, lat, lon, n]) => {
        const [x, y] = project(lat, lon)
        return { code, x, y, r: n > 120 ? 1.6 : n > 40 ? 1.1 : 0.7, o: n > 120 ? 0.55 : n > 40 ? 0.38 : 0.22 }
      }),
    [rows],
  )

  const pts = route.filter((p) => p.lat != null && p.lon != null).map((p) => ({ ...p, xy: project(p.lat, p.lon) }))
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.xy[0].toFixed(1)},${p.xy[1].toFixed(1)}`).join(' ')
  const key = pts.map((p) => p.code).join('-')
  const hl = highlight.filter((p) => p.lat != null).map((p) => ({ ...p, xy: project(p.lat, p.lon) }))

  return (
    <div className={className} style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Map of the Indian railway network">
        <g className="fill-slate-400 dark:fill-slate-500">
          {dots.map((p) => (
            <circle key={p.code} cx={p.x} cy={p.y} r={p.r} opacity={p.o} />
          ))}
        </g>

        {pts.length > 1 && (
          <g key={key}>
            <motion.path
              d={d}
              fill="none"
              stroke="#3b6cf6"
              strokeOpacity={0.25}
              strokeWidth={6}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: 'easeInOut' }}
            />
            <motion.path
              d={d}
              fill="none"
              stroke="#3b6cf6"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.2, ease: 'easeInOut' }}
            />
            {pts.map((p, i) => {
              const end = i === 0 || i === pts.length - 1
              return (
                <motion.circle
                  key={p.code + i}
                  cx={p.xy[0]}
                  cy={p.xy[1]}
                  r={end ? 4 : 2.2}
                  className={end ? 'fill-saffron-500 stroke-white dark:stroke-[#080c1c]' : 'fill-white stroke-brand-500 dark:fill-[#080c1c]'}
                  strokeWidth={end ? 1.5 : 1.2}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2 + (i / pts.length) * 1, type: 'spring', stiffness: 400, damping: 18 }}
                  onMouseEnter={() => setHover(p)}
                  onMouseLeave={() => setHover(null)}
                  style={{ cursor: 'pointer' }}
                />
              )
            })}
            {animateTrain && (
              <circle r={3.2} className="fill-saffron-500">
                <animateMotion dur={`${Math.max(4, pts.length * 0.5)}s`} repeatCount="indefinite" path={d} begin="1.2s" />
              </circle>
            )}
          </g>
        )}

        {hl.map((p) => (
          <g key={'hl' + p.code}>
            <circle cx={p.xy[0]} cy={p.xy[1]} r={9} className="fill-saffron-500/20">
              <animate attributeName="r" values="5;11;5" dur="2s" repeatCount="indefinite" />
            </circle>
            <circle cx={p.xy[0]} cy={p.xy[1]} r={3.5} className="fill-saffron-500 stroke-white" strokeWidth={1.2} />
            {p.label && (
              <text x={p.xy[0] + 6} y={p.xy[1] - 6} className="fill-slate-700 text-[9px] font-bold dark:fill-slate-200">
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-slate-900 px-2 py-1 text-xs font-medium text-white shadow-lg"
          style={{
            left: `${(project(hover.lat, hover.lon)[0] / W) * 100}%`,
            top: `${(project(hover.lat, hover.lon)[1] / H) * 100}%`,
            transform: 'translate(-50%, -140%)',
          }}
        >
          {hover.name ?? hover.code} <span className="opacity-60">{hover.code}</span>
          {hover.label && <div className="opacity-75">{hover.label}</div>}
        </div>
      )}
    </div>
  )
}
