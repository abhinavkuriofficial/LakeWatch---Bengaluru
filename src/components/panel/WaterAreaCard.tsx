import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Lake } from '../../types'
import { yearOnYear } from '../../lib/condition'
import { Card, SampleTag } from './common'

export function WaterAreaCard({ lake }: { lake: Lake }) {
  const { pct, prev } = yearOnYear(lake)
  const up = pct >= 0
  const colour = up ? '#22c55e' : '#ef4444'
  const values = lake.area_history.map((h) => h.area_ha)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = Math.max((max - min) * 0.25, 0.5)
  const gradId = `area-grad-${lake.id}`

  return (
    <Card
      title="Water Area"
      help="How much of the lake is covered by water, measured from satellite photos each year. 1 hectare (ha) is about the size of a football pitch and a half."
    >
      <div className="flex items-end justify-between gap-2">
        <div>
          <div className="font-display text-3xl font-bold text-white">
            {lake.area_ha_latest.toFixed(1)} <span className="text-base font-medium text-teal-50/70">ha</span>
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-sm font-semibold" style={{ color: colour }}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: up ? undefined : 'rotate(180deg)' }}>
              <path d="M12 5l7 8h-4v6H9v-6H5z" fill="currentColor" />
            </svg>
            <span>
              {up ? 'up' : 'down'} {Math.abs(pct).toFixed(1)}%
            </span>
            <span className="font-normal text-teal-50/60">vs {prev.year}</span>
          </div>
        </div>
        {lake.is_sample && <SampleTag />}
      </div>

      <div className="mt-3 h-24 w-full" role="img" aria-label={`Water area from ${lake.area_history[0].year} to ${lake.area_history.at(-1)!.year}: ${values.map((v) => v.toFixed(1)).join(', ')} hectares`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={lake.area_history} margin={{ top: 6, right: 6, bottom: 0, left: 6 }}>
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.45} />
                <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="year"
              tickLine={false}
              axisLine={false}
              padding={{ left: 12, right: 12 }}
              tick={{ fill: 'rgba(230,244,241,.55)', fontSize: 10 }}
              tickFormatter={(y) => `'${String(y).slice(2)}`}
              interval={0}
            />
            <YAxis hide domain={[min - pad, max + pad]} />
            <Tooltip
              cursor={{ stroke: 'rgba(153,246,228,.35)' }}
              contentStyle={{ background: '#06120f', border: '1px solid rgba(94,234,212,.25)', borderRadius: 12, fontSize: 12 }}
              labelStyle={{ color: '#99f6e4' }}
              formatter={(v) => [`${Number(v).toFixed(1)} ha`, 'Water area']}
            />
            <Area
              type="monotone"
              dataKey="area_ha"
              stroke="#2dd4bf"
              strokeWidth={2}
              fill={`url(#${gradId})`}
              dot={{ r: 3, fill: '#2dd4bf', stroke: '#06120f', strokeWidth: 1 }}
              activeDot={{ r: 5 }}
              isAnimationActive={!window.matchMedia('(prefers-reduced-motion: reduce)').matches}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
