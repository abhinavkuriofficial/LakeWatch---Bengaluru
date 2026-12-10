import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { TopBar } from '../components/TopBar'
import { AuthModal, type AuthMode } from '../auth/AuthModal'
import { loadLakes } from '../lib/lakesRepo'
import { longTrend } from '../lib/condition'
import { CONDITION_COLOUR, WATER_SWATCH } from '../lib/ui'
import type { Condition, Lake } from '../types'
import { SAFETY_COLOUR, SAFETY_HEADLINE, safetyLevel } from '../lib/safety'
import { useLang } from '../lib/lang'
import { LangSwitch } from '../components/panel/SafetyBanner'

type Filter = 'All' | Condition
type Sort = 'name' | 'area' | 'condition'
const RANK: Record<Condition, number> = { Poor: 0, Fair: 1, Good: 2 }

function LakeCard({ lake }: { lake: Lake }) {
  const c = CONDITION_COLOUR[lake.condition]
  const trend = longTrend(lake)
  const thumb = lake.crops?.['2025']
  const lang = useLang()
  const safety = safetyLevel(lake)
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <a
        href={`/?lake=${lake.id}`}
        className="glass group block overflow-hidden rounded-[20px] transition-transform hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
        aria-label={`${lake.name}, ${lake.locality}. Condition ${lake.condition}. Open on the map`}
      >
        <div className="relative aspect-[16/9] overflow-hidden bg-ink-950">
          {thumb ? (
            <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <div
              className="h-full w-full"
              style={{ background: `radial-gradient(circle at 35% 35%, ${WATER_SWATCH[lake.water_colour]}, #0b1f1a 80%)` }}
            />
          )}
          <span
            className="absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-xs font-semibold backdrop-blur"
            style={{ color: c, background: 'rgba(6,18,15,.8)', border: `1px solid ${c}88` }}
          >
            {lake.condition}
          </span>
          {lake.is_sample && (
            <span className="absolute top-2 right-2 rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-bold text-ink-950 uppercase">Sample</span>
          )}
        </div>
        <div className="p-4">
          <h2 className="font-display text-lg font-bold text-white">{lake.name}</h2>
          <p className="text-sm text-teal-50/65">{lake.locality}</p>
          {safety !== 'safe' && (
            <p
              lang={lang}
              className="mt-2 flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
              style={{ color: SAFETY_COLOUR[safety], background: `${SAFETY_COLOUR[safety]}1f` }}
            >
              <span aria-hidden="true">⚠</span>
              {SAFETY_HEADLINE[safety][lang]}
            </p>
          )}
          <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-teal-50/55">Open water</dt>
              <dd className="font-semibold text-white">{lake.area_ha_latest.toFixed(1)} ha</dd>
            </div>
            <div>
              <dt className="text-teal-50/55">Trend</dt>
              <dd className="font-semibold" style={{ color: trend >= 0 ? '#22c55e' : '#ef4444' }}>
                {trend >= 0 ? '▲' : '▼'} {Math.abs(trend).toFixed(0)}%
              </dd>
            </div>
            <div>
              <dt className="text-teal-50/55">Algae</dt>
              <dd className="font-semibold text-white">{lake.algae_level}</dd>
            </div>
          </dl>
          <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent">
            View on map
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </span>
        </div>
      </a>
    </motion.li>
  )
}

export default function LakesPage() {
  const [lakes, setLakes] = useState<Lake[] | null>(null)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState<Filter>('All')
  const [sort, setSort] = useState<Sort>('condition')
  const [query, setQuery] = useState('')
  const [warningsOnly, setWarningsOnly] = useState(false)
  const lang = useLang()
  const [auth, setAuth] = useState<AuthMode | null>(null)

  useEffect(() => {
    loadLakes()
      .then(({ lakes }) => setLakes(lakes))
      .catch(() => setError(true))
  }, [])

  const shown = useMemo(() => {
    if (!lakes) return []
    const q = query.trim().toLowerCase()
    return lakes
      .filter((l) => filter === 'All' || l.condition === filter)
      .filter((l) => !warningsOnly || safetyLevel(l) !== 'safe')
      .filter((l) => !q || l.name.toLowerCase().includes(q) || l.locality.toLowerCase().includes(q))
      .sort((a, b) =>
        sort === 'name'
          ? a.name.localeCompare(b.name)
          : sort === 'area'
            ? b.area_ha_latest - a.area_ha_latest
            : RANK[a.condition] - RANK[b.condition] || a.name.localeCompare(b.name),
      )
  }, [lakes, filter, sort, query, warningsOnly])

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { All: 0, Good: 0, Fair: 0, Poor: 0 }
    for (const l of lakes ?? []) {
      c.All++
      c[l.condition]++
    }
    return c
  }, [lakes])

  const warnings = useMemo(() => {
    const w = { caution: 0, danger: 0 }
    for (const l of lakes ?? []) {
      const s = safetyLevel(l)
      if (s !== 'safe') w[s]++
    }
    return w
  }, [lakes])

  const dataDate = lakes?.[0]
    ? new Date(lakes[0].updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : null

  return (
    <div className="min-h-full bg-ink-950 pb-12">
      <TopBar onAuth={setAuth} />

      <main className="mx-auto mt-6 max-w-6xl px-4">
        <h1 className="font-display text-3xl font-bold text-white">Bengaluru&apos;s lakes</h1>
        <p className="mt-1 text-sm text-teal-50/70">
          {lakes ? `${lakes.length} lakes watched from space.` : 'Loading…'} {dataDate && `Satellite data up to ${dataDate}.`}{' '}
          <a href="/docs" className="text-accent hover:underline">
            How ratings work
          </a>
        </p>

        {lakes && warnings.caution + warnings.danger > 0 && (
          <div
            role="note"
            lang={lang}
            className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-50"
          >
            <span className="text-lg" aria-hidden="true">⚠</span>
            <p className="min-w-0 flex-1">
              {
                {
                  en: `${warnings.danger} lakes have a danger warning and ${warnings.caution} need caution. Check before you visit, fish or let pets near the water.`,
                  hi: `${warnings.danger} झीलों पर खतरे की चेतावनी है और ${warnings.caution} पर सावधानी ज़रूरी है। जाने, मछली पकड़ने या पालतू जानवरों को पानी के पास ले जाने से पहले देख लें।`,
                  kn: `${warnings.danger} ಕೆರೆಗಳಿಗೆ ಅಪಾಯದ ಎಚ್ಚರಿಕೆ ಇದೆ ಮತ್ತು ${warnings.caution} ಕೆರೆಗಳಲ್ಲಿ ಎಚ್ಚರಿಕೆ ಅಗತ್ಯ. ಭೇಟಿ, ಮೀನುಗಾರಿಕೆ ಅಥವಾ ಸಾಕುಪ್ರಾಣಿಗಳನ್ನು ನೀರಿನ ಬಳಿ ಕರೆದೊಯ್ಯುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.`,
                }[lang]
              }
            </p>
            <LangSwitch />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            aria-pressed={warningsOnly}
            onClick={() => setWarningsOnly((w) => !w)}
            className={
              'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium ' +
              (warningsOnly ? 'border-red-300 bg-red-400 text-ink-950' : 'border-red-300/30 bg-ink-900/70 text-red-100 hover:text-white')
            }
          >
            <span aria-hidden="true">⚠</span> Warnings only <span className="opacity-70">{warnings.caution + warnings.danger}</span>
          </button>
          <div role="group" aria-label="Filter by condition" className="flex gap-1 rounded-full border border-teal-300/15 bg-ink-900/70 p-1">
            {(['All', 'Good', 'Fair', 'Poor'] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ' +
                  (filter === f ? 'bg-accent-strong text-ink-950' : 'text-teal-50/75 hover:text-white')
                }
              >
                {f !== 'All' && <span className="h-2 w-2 rounded-full" style={{ background: CONDITION_COLOUR[f] }} aria-hidden="true" />}
                {f} <span className="opacity-70">{counts[f]}</span>
              </button>
            ))}
          </div>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or area…"
            aria-label="Search lakes"
            className="min-w-[200px] flex-1 rounded-full border border-teal-300/15 bg-ink-900/70 px-4 py-1.5 text-sm text-white placeholder:text-teal-50/45 focus:border-accent focus:outline-none"
          />
          <label className="flex items-center gap-2 text-sm text-teal-50/70">
            Sort
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-full border border-teal-300/15 bg-ink-900 px-3 py-1.5 text-sm text-white focus:border-accent focus:outline-none"
            >
              <option value="condition">Needs most care first</option>
              <option value="area">Biggest first</option>
              <option value="name">A to Z</option>
            </select>
          </label>
        </div>

        {error ? (
          <p role="alert" className="mt-8 rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">
            The lakes could not load. Please refresh the page.
          </p>
        ) : !lakes ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="h-72 animate-pulse rounded-[20px] bg-teal-100/5" />
            ))}
          </ul>
        ) : shown.length === 0 ? (
          <p className="glass mt-8 rounded-[20px] p-8 text-center text-sm text-teal-50/70">No lakes match. Try another filter or name.</p>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {shown.map((l) => (
                <LakeCard key={l.id} lake={l} />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </main>

      <AnimatePresence>{auth && <AuthModal mode={auth} onModeChange={setAuth} onClose={() => setAuth(null)} />}</AnimatePresence>
    </div>
  )
}
