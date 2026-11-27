import { useState } from 'react'
import type { Lake } from '../../types'
import { Card } from './common'

/*
 * Before / after comparison from yearly Sentinel-2 cloud-free composites (EOX s2cloudless).
 * These are real satellite images; the pipeline stage will swap in our own cropped images.
 */

const BEFORE = 2019
const AFTER = 2025
const W = 640
const H = 300
const TILE = 256

const tileUrl = (year: number, z: number, x: number, y: number) =>
  `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-${year}_3857/default/g/${z}/${y}/${x}.jpg`

function project([lng, lat]: [number, number], z: number) {
  const scale = TILE * 2 ** z
  const s = Math.sin((lat * Math.PI) / 180)
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale,
  }
}

function TileImage({ year, lake }: { year: number; lake: Lake }) {
  const z = lake.area_ha_latest > 120 ? 14 : 15
  const c = project(lake.centroid, z)
  const left = c.x - W / 2
  const top = c.y - H / 2
  const tiles = []
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + W) / TILE); tx++) {
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + H) / TILE); ty++) {
      tiles.push(
        <img
          key={`${tx}-${ty}`}
          src={tileUrl(year, z, tx, ty)}
          alt=""
          draggable={false}
          className="absolute max-w-none select-none"
          style={{ left: tx * TILE - left, top: ty * TILE - top, width: TILE, height: TILE }}
        />,
      )
    }
  }
  return (
    <div className="absolute top-1/2 left-1/2" style={{ width: W, height: H, marginLeft: -W / 2, marginTop: -H / 2 }}>
      {tiles}
    </div>
  )
}

/** Our own pipeline crop (dry-season composite of that year) when available, otherwise EOX yearly tiles. */
function Picture({ year, lake }: { year: number; lake: Lake }) {
  const crop = lake.crops?.[String(year)]
  if (crop) return <img src={crop} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover select-none" />
  return <TileImage year={year} lake={lake} />
}

export function BeforeAfter({ lake }: { lake: Lake }) {
  const [split, setSplit] = useState(50)

  return (
    <Card
      title="Before / After"
      help="Drag the handle to compare the lake from space in 2019 (left) and 2025 (right). Each picture is a cloud-free blend of a whole year of Sentinel-2 photos."
    >
      <div className="relative aspect-[16/10] w-full touch-none overflow-hidden rounded-xl bg-ink-950">
        <div className="absolute inset-0" aria-hidden="true">
          <Picture year={BEFORE} lake={lake} />
        </div>
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }} aria-hidden="true">
          <Picture year={AFTER} lake={lake} />
        </div>

        {/* Handle */}
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,.6)]" style={{ left: `${split}%` }}>
          <span className="absolute top-1/2 left-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-ink-900/90 text-white">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m9 7-5 5 5 5M15 7l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </span>
        </div>

        <span className="absolute top-2 left-2 rounded-full bg-ink-950/80 px-2.5 py-0.5 text-xs font-semibold text-white">{BEFORE}</span>
        <span className="absolute top-2 right-2 rounded-full bg-accent-strong px-2.5 py-0.5 text-xs font-semibold text-ink-950">{AFTER}</span>

        {/* Invisible range input gives drag, touch and keyboard control for free */}
        <input
          type="range"
          min={0}
          max={100}
          value={split}
          onChange={(e) => setSplit(Number(e.target.value))}
          aria-label={`Compare ${BEFORE} and ${AFTER} satellite images of ${lake.name}`}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <p className="mt-2 text-[11px] text-teal-50/55">
        {lake.crops?.[String(AFTER)]
          ? `Sentinel-2, January to May of ${BEFORE} and ${AFTER}, cloud-free blend (contains modified Copernicus Sentinel data).`
          : `Sentinel-2 cloudless ${BEFORE} and ${AFTER} by EOX (contains modified Copernicus Sentinel data).`}
      </p>
    </Card>
  )
}
