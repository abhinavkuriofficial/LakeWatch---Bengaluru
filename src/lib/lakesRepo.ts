import type { Lake } from '../types'
import { LAKES } from '../data/lakes'
import { withOutlineCentres } from '../data/geo'
import { supabase } from './supabase'

export interface LakeRow {
  id: string
  name: string
  locality: string
  polygon_id: string | null
  lng: number
  lat: number
  area_ha_latest: number | null
  condition: Lake['condition'] | null
  water_colour: Lake['water_colour'] | null
  algae_level: Lake['algae_level'] | null
  turbidity: Lake['turbidity'] | null
  is_sample: boolean
  hidden: boolean
  updated_at: string
  lake_area_history: { year: number; area_ha: number }[]
  /** Computed by the database function geom_geojson (supabase/stage6.sql) */
  geom_geojson?: import('geojson').MultiPolygon | null
  lake_images?: { year: number | null; url: string }[]
}

const LAKE_COLUMNS =
  'id, name, locality, polygon_id, lng, lat, area_ha_latest, condition, water_colour, algae_level, turbidity, is_sample, hidden, updated_at, lake_area_history(year, area_ha)'

// Extra columns added by stage 6 (real outlines + satellite crops). Older databases simply skip them.
const STAGE6_COLUMNS = `${LAKE_COLUMNS}, geom_geojson, lake_images(year, url, source, status)`

export async function fetchLakeRows(): Promise<LakeRow[]> {
  if (!supabase) throw new Error('No database connected')
  const full = await supabase
    .from('lakes')
    .select(STAGE6_COLUMNS)
    .eq('lake_images.source', 'sentinel')
    .eq('lake_images.status', 'approved')
    .order('name')
  if (!full.error) return (full.data ?? []) as unknown as LakeRow[]
  const { data, error } = await supabase.from('lakes').select(LAKE_COLUMNS).order('name')
  if (error) throw error
  return (data ?? []) as unknown as LakeRow[]
}

function toLake(r: LakeRow): Lake | null {
  // Skip lakes the pipeline has not filled in yet.
  if (r.area_ha_latest == null || !r.condition || !r.water_colour || !r.algae_level || !r.turbidity) return null
  const history = [...r.lake_area_history]
    .sort((a, b) => a.year - b.year)
    .map((h) => ({ year: h.year, area_ha: Number(h.area_ha) }))
  if (history.length < 2) return null
  return {
    id: r.id,
    name: r.name,
    locality: r.locality,
    centroid: [r.lng, r.lat],
    area_ha_latest: Number(r.area_ha_latest),
    condition: r.condition,
    water_colour: r.water_colour,
    algae_level: r.algae_level,
    turbidity: r.turbidity,
    updated_at: r.updated_at,
    area_history: history,
    is_sample: r.is_sample,
    geom: r.geom_geojson ?? null,
    crops: Object.fromEntries((r.lake_images ?? []).filter((i) => i.year).map((i) => [String(i.year), i.url])),
  }
}

/**
 * Lakes for the public map: from Supabase when it is connected and seeded,
 * otherwise the local sample file, so the app always works.
 */
export async function loadLakes(): Promise<{ lakes: Lake[]; source: 'database' | 'local' }> {
  if (!supabase) return { lakes: withOutlineCentres(LAKES), source: 'local' }
  try {
    const rows = await Promise.race([
      fetchLakeRows(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 6000)),
    ])
    const lakes = rows.filter((r) => !r.hidden).map(toLake).filter((l): l is Lake => !!l)
    if (lakes.length === 0) return { lakes: withOutlineCentres(LAKES), source: 'local' }
    return { lakes: withOutlineCentres(lakes), source: 'database' }
  } catch (e) {
    console.warn('Using local sample lakes:', e)
    return { lakes: withOutlineCentres(LAKES), source: 'local' }
  }
}
