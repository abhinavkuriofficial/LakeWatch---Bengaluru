import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import type { Lake } from '../types'
import outlinesFile from './lake-outlines.json'

/*
 * PLACEHOLDER SHAPES.
 *
 * 1. CITY_OUTLINE is a hand-drawn, approximate outline of the BBMP area.
 *    The real BBMP boundary file will replace it.
 * 2. Lake shapes are circles sized from each lake's sample area.
 *    Real OpenStreetMap lake polygons will replace them in the pipeline stage.
 */

// [lng, lat] points going clockwise around the city.
export const CITY_OUTLINE: [number, number][] = [
  [77.5605, 13.1385],
  [77.6185, 13.1435],
  [77.6655, 13.1095],
  [77.6915, 13.0705],
  [77.7385, 13.0455],
  [77.7795, 13.0015],
  [77.7805, 12.9505],
  [77.7585, 12.9055],
  [77.7135, 12.8785],
  [77.6655, 12.8485],
  [77.6105, 12.8335],
  [77.5605, 12.8405],
  [77.5205, 12.8685],
  [77.4855, 12.8945],
  [77.4655, 12.9405],
  [77.4705, 12.9905],
  [77.4855, 13.0405],
  [77.5055, 13.0905],
  [77.5305, 13.1205],
  [77.5605, 13.1385],
]

export const cityBoundary: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'BBMP (approximate)' },
      geometry: { type: 'Polygon', coordinates: [CITY_OUTLINE] },
    },
  ],
}

export const CITY_CENTRE: [number, number] = [77.6, 12.975]

/** Bounding box the map is not allowed to leave (Bengaluru only). */
export const MAX_BOUNDS: [[number, number], [number, number]] = [
  [77.25, 12.65],
  [77.95, 13.3],
]

/** A circle with the same area as the lake, as a stand-in polygon. */
function circlePolygon([lng, lat]: [number, number], areaHa: number, steps = 48): Polygon {
  const radiusM = Math.sqrt((areaHa * 10_000) / Math.PI)
  const dLat = radiusM / 111_320
  const dLng = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180))
  const ring: [number, number][] = []
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    ring.push([lng + dLng * Math.cos(t), lat + dLat * Math.sin(t)])
  }
  return { type: 'Polygon', coordinates: [ring] }
}

/** Real lake outlines from OpenStreetMap (made by pipeline/step1_fetch_osm_lakes.py). */
const OUTLINES = new Map(
  (outlinesFile as unknown as FeatureCollection<MultiPolygon, { id: string; centroid: [number, number]; osm_id: string }>).features.map(
    (f) => [f.properties.id, f],
  ),
)

/** Uses the real outline's centre for each pin when we have one. */
export function withOutlineCentres(lakes: Lake[]): Lake[] {
  return lakes.map((l) => {
    const o = OUTLINES.get(l.id)
    return o ? { ...l, centroid: o.properties.centroid } : l
  })
}

export function lakeShapes(lakes: Lake[]): FeatureCollection<Polygon | MultiPolygon> {
  return {
    type: 'FeatureCollection',
    features: lakes.map(
      (lake): Feature<Polygon | MultiPolygon> => ({
        type: 'Feature',
        id: lake.id,
        properties: { id: lake.id, name: lake.name },
        // Real outline when available; otherwise a circle of the right size as a stand-in.
        geometry: lake.geom ?? OUTLINES.get(lake.id)?.geometry ?? circlePolygon(lake.centroid, lake.area_ha_latest),
      }),
    ),
  }
}

export function isInsideBengaluru([lng, lat]: [number, number]) {
  const [[w, s], [e, n]] = MAX_BOUNDS
  return lng >= w && lng <= e && lat >= s && lat <= n
}
