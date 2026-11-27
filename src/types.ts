// Shapes mirror the planned Supabase tables (see brief: DATA MODEL),
// so swapping the local seed data for the database later is a small change.

export type Condition = 'Good' | 'Fair' | 'Poor'
export type WaterColour = 'Blue' | 'Greenish Blue' | 'Green' | 'Olive/Brown'
export type AlgaeLevel = 'Low' | 'Moderate' | 'High'
export type Turbidity = 'Clear' | 'Moderate' | 'Murky'

export interface Lake {
  id: string
  name: string
  locality: string
  /** [longitude, latitude] */
  centroid: [number, number]
  area_ha_latest: number
  condition: Condition
  water_colour: WaterColour
  algae_level: AlgaeLevel
  turbidity: Turbidity
  updated_at: string
  /** Yearly water area, 2019 to 2025 (lake_area_history table) */
  area_history: { year: number; area_ha: number }[]
  /** true while the numbers are placeholders, not satellite measurements */
  is_sample: boolean
  /** Lake outline from the database (OpenStreetMap), when available */
  geom?: import('geojson').MultiPolygon | null
  /** Cloud-free Sentinel-2 crops made by the pipeline, keyed by year */
  crops?: Record<string, string>
}
