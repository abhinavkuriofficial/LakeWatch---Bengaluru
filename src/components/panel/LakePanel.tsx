import { motion } from 'framer-motion'
import type { Lake } from '../../types'
import { CONDITION_COLOUR, CONDITION_HINT, WATER_SWATCH } from '../../lib/ui'
import { getLakePhotos, type LakePhoto } from '../../lib/photos'
import { useAsync } from '../../lib/useAsync'
import { getCommunityPhotos } from '../../lib/reports'
import { useAuth } from '../../auth/AuthProvider'
import { HelpTip } from './common'
import { PhotoCarousel } from './PhotoCarousel'
import { WeatherStrip } from './WeatherStrip'
import { WaterAreaCard } from './WaterAreaCard'
import { ConditionCard, WaterQualityCard } from './QualityCards'
import { BeforeAfter } from './BeforeAfter'
import { SafetyBanner } from './SafetyBanner'

interface Props {
  lake: Lake
  isMobile: boolean
  onClose: () => void
  onReport: () => void
}

function LeafIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15M5 19l7-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

export function LakePanel({ lake, isMobile, onClose, onReport }: Props) {
  const { user } = useAuth()
  const [photos, retryPhotos] = useAsync<LakePhoto[]>(lake.id, async (signal) => {
    // Wikimedia photos plus approved community photos, interleaved.
    const [wiki, community] = await Promise.allSettled([
      getLakePhotos(lake.id, lake.name, lake.centroid, signal),
      getCommunityPhotos(lake.id),
    ])
    const a = wiki.status === 'fulfilled' ? wiki.value : []
    const b = community.status === 'fulfilled' ? community.value : []
    if (wiki.status === 'rejected' && b.length === 0) throw wiki.reason
    const mixed: LakePhoto[] = []
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) mixed.push(a[i])
      if (b[i]) mixed.push(b[i])
    }
    return mixed.slice(0, 8)
  })
  const thumb = photos.status === 'ready' ? photos.data[0]?.thumb : undefined
  const colour = CONDITION_COLOUR[lake.condition]
  const dataDate = new Date(lake.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <motion.aside
      aria-label={`${lake.name} details`}
      initial={isMobile ? { y: '100%' } : { x: 60, opacity: 0 }}
      animate={isMobile ? { y: 0 } : { x: 0, opacity: 1 }}
      exit={isMobile ? { y: '100%' } : { x: 60, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 32 }}
      className={
        'glass absolute z-20 flex flex-col overflow-hidden ' +
        (isMobile
          ? 'inset-x-0 bottom-0 max-h-[72%] rounded-t-[24px]'
          : 'top-3 right-3 bottom-3 w-[clamp(360px,38vw,540px)] rounded-[20px]')
      }
    >
      {isMobile && <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-teal-50/30" aria-hidden="true" />}

      {/* 1. Header */}
      <header className="flex shrink-0 items-start gap-3 border-b border-teal-100/10 p-4">
        {thumb ? (
          <img src={thumb} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-white/10" />
        ) : (
          <span
            className="h-14 w-14 shrink-0 rounded-xl ring-1 ring-white/10"
            style={{ background: `radial-gradient(circle at 35% 35%, ${WATER_SWATCH[lake.water_colour]}, #0b1f1a 85%)` }}
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold text-white">{lake.name}</h2>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-teal-50/70">
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="12" cy="9.5" r="2.5" fill="currentColor" />
            </svg>
            {lake.locality}, Bengaluru
          </p>
          <span
            className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ background: `${colour}26`, color: colour, border: `1px solid ${colour}66` }}
            title={CONDITION_HINT[lake.condition]}
          >
            <LeafIcon />
            {lake.condition}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <HelpTip
            label="About this lake's data"
            align="right"
            text={`Satellite numbers dated ${dataDate}${lake.is_sample ? ' are SAMPLE values for now, not real measurements' : ''}. Photos: Wikimedia Commons. Weather: Open-Meteo. Location is approximate until real lake outlines are added.`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lake details"
            className="grid h-9 w-9 place-items-center rounded-full text-teal-50/70 hover:bg-white/10 hover:text-white"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
        {/* Public safety status and alerts, first thing people see */}
        <SafetyBanner key={lake.id} lake={lake} />

        {lake.is_sample && (
          <p className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs leading-snug text-amber-100">
            <strong>Sample data.</strong> Water area, quality and condition are placeholders until the satellite
            pipeline runs. Photos, weather and before/after images are real.
          </p>
        )}

        {/* 2. Photos */}
        <PhotoCarousel lakeName={lake.name} state={photos} onRetry={retryPhotos} />

        {/* 3. Weather */}
        <WeatherStrip lake={lake} />

        {/* 4-6. Satellite cards */}
        <div className="grid gap-3 sm:grid-cols-2">
          <WaterAreaCard lake={lake} />
          <WaterQualityCard lake={lake} />
        </div>
        <ConditionCard lake={lake} />

        {/* 7. Before / after */}
        <BeforeAfter lake={lake} />

        <p className="text-center text-[11px] text-teal-50/50">
          Satellite data date: {dataDate} · Source: Copernicus Sentinel-2
        </p>
      </div>

      {/* 8. Report */}
      <div className="shrink-0 border-t border-teal-100/10 p-4">
        <button
          type="button"
          onClick={onReport}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-good py-3 font-semibold text-ink-950 transition-transform hover:brightness-110 active:scale-[.98]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          Report / Upload Photo
        </button>
        <p className="mt-1.5 text-center text-[11px] text-teal-50/55">
          {user ? 'Share a photo or note about this lake' : 'Login needed to report'}
        </p>
      </div>
    </motion.aside>
  )
}
