import type { Lake } from '../../types'
import { describeWeather, getWeather, type Weather } from '../../lib/weather'
import { useAsync } from '../../lib/useAsync'
import { ErrorNote, Skeleton } from './common'

function WeatherIcon({ kind }: { kind: ReturnType<typeof describeWeather>['icon'] }) {
  const sun = <circle cx="12" cy="12" r="4.5" fill="#fbbf24" />
  const cloud = <path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 11 3.5 3.5 0 0 0 7 18z" fill="#e2e8f0" />
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'sun' && sun}
      {kind === 'partly' && (
        <>
          <circle cx="9" cy="9" r="4" fill="#fbbf24" />
          <g transform="translate(2 2)">{cloud}</g>
        </>
      )}
      {(kind === 'cloud' || kind === 'fog') && cloud}
      {kind === 'fog' && <path d="M5 20h14M7 22h10" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />}
      {(kind === 'rain' || kind === 'storm') && (
        <>
          <g transform="translate(0 -3)">{cloud}</g>
          <path d="M9 18l-1 3M13 18l-1 3M17 18l-1 3" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {kind === 'storm' && <path d="M12 15l-2 4h3l-2 4" fill="none" stroke="#facc15" strokeWidth="1.5" />}
    </svg>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-teal-50/60">{label}</div>
      <div className="truncate text-sm font-semibold text-white">{value}</div>
    </div>
  )
}

export function WeatherStrip({ lake }: { lake: Lake }) {
  const [state, retry] = useAsync<Weather>(lake.id, (signal) => getWeather(lake.id, lake.centroid, signal))

  if (state.status === 'loading') return <Skeleton className="h-[84px] w-full" />
  if (state.status === 'error') return <ErrorNote message="Today's weather could not load." onRetry={retry} />

  const w = state.data
  const d = describeWeather(w.code)
  const observed = new Date(w.observedAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })

  return (
    <section className="flex items-center gap-3 rounded-2xl border border-teal-200/10 bg-ink-950/45 p-3" aria-label="Today's weather">
      <WeatherIcon kind={d.icon} />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-teal-50/60">
          Today&apos;s Weather · Observed on {observed}
        </div>
        <div className="mt-1 grid grid-cols-4 gap-2">
          <Stat label="Temp" value={`${Math.round(w.temperature)}°C`} />
          <Stat label="Humidity" value={`${Math.round(w.humidity)}%`} />
          <Stat label="Wind" value={`${Math.round(w.windKmh)} km/h`} />
          <Stat label="Sky" value={d.label} />
        </div>
      </div>
    </section>
  )
}
