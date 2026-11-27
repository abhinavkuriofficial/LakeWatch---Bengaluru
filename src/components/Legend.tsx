import { CONDITION_COLOUR, CONDITION_HINT } from '../lib/ui'
import type { Condition } from '../types'

const CONDITIONS: Condition[] = ['Good', 'Fair', 'Poor']

export function Legend() {
  return (
    <div className="glass w-[220px] rounded-[20px] p-4 text-sm">
      <h2 className="font-display text-[13px] font-bold tracking-wide text-white">Lake Condition</h2>
      <ul className="mt-2 space-y-1.5">
        {CONDITIONS.map((c) => (
          <li key={c} className="flex items-center gap-2" title={CONDITION_HINT[c]}>
            <span className="h-3 w-3 rounded-full" style={{ background: CONDITION_COLOUR[c] }} aria-hidden="true" />
            <span className="text-teal-50/90">{c}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-4 flex items-center gap-1.5 font-display text-[13px] font-bold tracking-wide text-white">
        NDVI (Greenness)
        <span
          tabIndex={0}
          role="note"
          aria-label="NDVI shows how green and leafy the land is, measured from space."
          title="NDVI shows how green and leafy the land is, measured from space."
          className="grid h-4 w-4 cursor-help place-items-center rounded-full border border-teal-200/50 text-[10px] text-teal-100"
        >
          ?
        </span>
      </h2>
      <div
        className="mt-2 h-2.5 rounded-full"
        style={{ background: 'linear-gradient(90deg, #c2703d, #e3b867, #d9e37a, #7cc35a, #1f7a3a)' }}
        aria-hidden="true"
      />
      <div className="mt-1 flex justify-between text-[11px] text-teal-50/70">
        <span>Low (Dry/Bare)</span>
        <span>High (Vegetation)</span>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-amber-200/80">
        Greenness overlay arrives with the satellite pipeline. The map shows natural-colour imagery for now.
      </p>
    </div>
  )
}
