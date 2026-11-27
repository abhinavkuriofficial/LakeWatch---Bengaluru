import type { Condition, Lake } from '../types'

/** Change in water area versus the previous year, in percent. */
export function yearOnYear(lake: Lake) {
  const h = lake.area_history
  const last = h[h.length - 1]
  const prev = h[h.length - 2]
  return { pct: ((last.area_ha - prev.area_ha) / prev.area_ha) * 100, last, prev }
}

/** Change in water area across the whole record (first year to latest), in percent. */
export function longTrend(lake: Lake) {
  const h = lake.area_history
  return ((h[h.length - 1].area_ha - h[0].area_ha) / h[0].area_ha) * 100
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
