import type { AlgaeLevel, Lake, Turbidity } from '../../types'
import { CONDITION_COLOUR, CONDITION_HINT, WATER_SWATCH } from '../../lib/ui'
import { conditionReason } from '../../lib/condition'
import { Card, HelpTip, SampleTag } from './common'

const LEVEL_COLOUR: Record<AlgaeLevel | Turbidity, string> = {
  Low: '#22c55e',
  Clear: '#22c55e',
  Moderate: '#f59e0b',
  High: '#ef4444',
  Murky: '#ef4444',
}

function Row({ label, help, children }: { label: string; help: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="flex items-center gap-1.5 text-sm text-teal-50/75">
        {label}
        <HelpTip text={help} />
      </span>
      {children}
    </div>
  )
}

function LevelPill({ value }: { value: AlgaeLevel | Turbidity }) {
  const c = LEVEL_COLOUR[value]
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ color: c, background: `${c}22`, border: `1px solid ${c}55` }}>
      {value}
    </span>
  )
}

export function WaterQualityCard({ lake }: { lake: Lake }) {
  return (
    <Card title="Water Quality">
      <div className="divide-y divide-teal-100/10">
        <Row
          label="Colour"
          help="The colour of the lake seen from space. Blue usually means cleaner water; green or brown can mean algae or mud."
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <span className="h-4 w-4 rounded-md ring-1 ring-white/25" style={{ background: WATER_SWATCH[lake.water_colour] }} aria-hidden="true" />
            {lake.water_colour}
          </span>
        </Row>
        <Row
          label="Algae level"
          help="Algae are tiny green plants in water. A little is natural; a lot usually means sewage or fertiliser is feeding them, which harms fish."
        >
          <LevelPill value={lake.algae_level} />
        </Row>
        <Row
          label="Turbidity"
          help="How cloudy or muddy the water is. Clear water lets sunlight reach plants and fish; murky water often carries silt or waste."
        >
          <LevelPill value={lake.turbidity} />
        </Row>
      </div>
      {lake.is_sample && (
        <div className="mt-1 flex justify-end">
          <SampleTag />
        </div>
      )}
    </Card>
  )
}

export function ConditionCard({ lake }: { lake: Lake }) {
  const c = CONDITION_COLOUR[lake.condition]
  return (
    <Card
      title="Lake Condition"
      help="An overall rating from the water area trend, algae level and cloudiness. Good = healthy, Fair = needs watching, Poor = under stress."
    >
      <div className="flex items-start gap-3">
        <span
          className="shrink-0 rounded-xl px-3 py-1.5 font-display text-base font-bold"
          style={{ color: c, background: `${c}22`, border: `1px solid ${c}66` }}
          title={CONDITION_HINT[lake.condition]}
        >
          {lake.condition}
        </span>
        <p className="text-sm leading-snug text-teal-50/85">{conditionReason(lake)}</p>
      </div>
    </Card>
  )
}
