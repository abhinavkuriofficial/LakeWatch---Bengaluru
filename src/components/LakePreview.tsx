import { motion } from 'framer-motion'
import type { Lake } from '../types'
import { CONDITION_COLOUR, CONDITION_HINT, WATER_SWATCH } from '../lib/ui'

interface Props {
  lake: Lake
  isMobile: boolean
  onClose: () => void
}

/**
 * Stage 2 placeholder for the right-hand lake panel.
 * Stage 3 replaces this with the full panel (photos, weather, water area chart,
 * water quality, before/after slider, report button).
 */
export function LakePreview({ lake, isMobile, onClose }: Props) {
  const colour = CONDITION_COLOUR[lake.condition]
  const first = lake.area_history[0]
  const date = new Date(lake.updated_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <motion.aside
      key={lake.id}
      aria-label={`${lake.name} details`}
      initial={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
      animate={isMobile ? { y: 0 } : { x: 0, opacity: 1 }}
      exit={isMobile ? { y: '100%' } : { x: 40, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      className={
        'glass absolute z-20 rounded-[20px] p-5 ' +
        (isMobile ? 'inset-x-2 bottom-2' : 'top-3 right-3 w-[380px]')
      }
    >
      <div className="flex items-start gap-3">
        <span
          className="h-14 w-14 shrink-0 rounded-xl ring-1 ring-white/10"
          style={{ background: `radial-gradient(circle at 35% 35%, ${WATER_SWATCH[lake.water_colour]}, #0b1f1a 85%)` }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-xl font-bold text-white">{lake.name}</h2>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-teal-50/70">
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 22s7-7.2 7-12.5A7 7 0 0 0 5 9.5C5 14.8 12 22 12 22z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="12" cy="9.5" r="2.5" fill="currentColor" />
            </svg>
            {lake.locality}, Bengaluru
          </p>
          <span
            className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ background: `${colour}26`, color: colour, border: `1px solid ${colour}66` }}
            title={CONDITION_HINT[lake.condition]}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: colour }} aria-hidden="true" />
            {lake.condition}
          </span>
        </div>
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

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-ink-950/50 p-3">
          <div className="text-xs text-teal-50/65">Water area</div>
          <div className="mt-1 font-display text-2xl font-bold text-white">
            {lake.area_ha_latest.toFixed(1)} <span className="text-sm font-medium text-teal-50/70">ha</span>
          </div>
          <div className="text-[11px] text-teal-50/55">
            was {first.area_ha.toFixed(1)} ha in {first.year}
          </div>
        </div>
        <div className="rounded-2xl bg-ink-950/50 p-3">
          <div className="text-xs text-teal-50/65">Water colour</div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="h-5 w-5 rounded-md ring-1 ring-white/20"
              style={{ background: WATER_SWATCH[lake.water_colour] }}
              aria-hidden="true"
            />
            <span className="text-sm font-semibold text-white">{lake.water_colour}</span>
          </div>
          <div className="mt-1 text-[11px] text-teal-50/55">Algae: {lake.algae_level}</div>
        </div>
      </div>

      {lake.is_sample && (
        <p className="mt-3 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs leading-snug text-amber-100">
          <strong>Sample data.</strong> These numbers are placeholders, not satellite measurements yet. Location is
          approximate.
        </p>
      )}
      <p className="mt-3 text-xs text-teal-50/55">
        Data date: {date} · Full details (photos, weather, trend chart, before/after) come in the next stage.
      </p>
    </motion.aside>
  )
}
