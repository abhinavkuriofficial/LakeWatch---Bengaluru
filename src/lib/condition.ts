import type { Condition, Lake } from '../types'

/** Change in water area versus the previous year, in percent. */
export function yearOnYear(lake: Lake) {
  const h = lake.area_history
  const last = h[h.length - 1]
  const prev = h[h.length - 2]
  // A lake with no open water last year has no meaningful percentage change.
  const pct = prev.area_ha > 0 ? ((last.area_ha - prev.area_ha) / prev.area_ha) * 100 : last.area_ha > 0 ? 100 : 0
  return { pct, last, prev }
}

/**
 * Change in water area across the record, in percent: the average of the last two years
 * versus the first two (so one weedy or cloudy year doesn't swing the rating).
 * Same rule as pipeline/common.py.
 */
export function longTrend(lake: Lake) {
  const a = lake.area_history.map((h) => h.area_ha)
  const start = (a[0] + a[1]) / 2
  const end = (a[a.length - 1] + a[a.length - 2]) / 2
  if (!start) return end === 0 ? 0 : 100
  return ((end - start) / start) * 100
}

/*
 * CONDITION RULE TABLE (also shown on the /docs page later)
 *
 * Each lake gets "stress points":
 *   Water area since 2019 : growing or steady = 0, shrinking 0-3% = 1, shrinking more than 3% = 2
 *   Algae level           : Low = 0, Moderate = 1, High = 2
 *   Turbidity             : Clear = 0, Moderate = 1, Murky = 2
 *
 *   0-1 points = Good,  2-3 points = Fair,  4 or more = Poor
 */
export function stressPoints(lake: Lake) {
  const trend = longTrend(lake)
  const area = trend >= 0 ? 0 : trend >= -3 ? 1 : 2
  const algae = { Low: 0, Moderate: 1, High: 2 }[lake.algae_level]
  const turbidity = { Clear: 0, Moderate: 1, Murky: 2 }[lake.turbidity]
  return area + algae + turbidity
}

export function rateCondition(lake: Lake): Condition {
  const p = stressPoints(lake)
  return p <= 1 ? 'Good' : p <= 3 ? 'Fair' : 'Poor'
}

/** One plain-language sentence explaining the condition rating. */
export function conditionReason(lake: Lake) {
  const trend = longTrend(lake)
  const area =
    trend > 1
      ? 'Water area is increasing'
      : trend >= 0
        ? 'Water area is stable'
        : trend >= -3
          ? 'Water area is shrinking slightly'
          : 'Water area is shrinking'
  const algae = { Low: 'algae level is low', Moderate: 'algae level is moderate', High: 'algae level is high' }[
    lake.algae_level
  ]
  const turbidity = {
    Clear: 'the water is clear',
    Moderate: 'the water is a little cloudy',
    Murky: 'the water is murky',
  }[lake.turbidity]
  return `${area}, ${algae}, and ${turbidity}.`
}
