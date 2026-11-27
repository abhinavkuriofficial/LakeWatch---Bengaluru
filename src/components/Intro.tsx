import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import maplibregl, { type Map as MlMap } from 'maplibre-gl'
import { CITY_CENTRE, CITY_OUTLINE } from '../data/geo'
import { CITY_VIEW_BOUNDS } from './MapView'

/*
 * INTRO SEQUENCE (about 18 seconds, skippable, plays once)
 *  1. Stars + the real Earth (MapLibre globe with Sentinel-2 imagery), covered by clouds
 *  2. Clouds slide apart; title fades in
 *  3. Zoom: globe -> south India (India border glows teal) -> Bengaluru (pulsing target)
 *  4. The city outline draws itself; 5 lake pins drop in
 *  5. "Bengaluru, India" + "Enter LakeWatch"
 * The map underneath is the same one the dashboard uses, so entering is a smooth hand-over.
 */

export const INTRO_SEEN_KEY = 'lakewatch-intro-seen-v1'
const INTRO_LAKES = ['ulsoor', 'hebbal', 'sankey', 'bellandur', 'varthur']
const TEAL = '#5eead4'

type Phase = 'clouds' | 'title' | 'flying' | 'drawing' | 'ready'

interface Props {
  map: MlMap | null
  /** true = play the full animation; false = reduced motion, show the end card only */
  animated: boolean
  onEnter: () => void
}


function flyAndWait(map: MlMap, options: maplibregl.FlyToOptions) {
  // Stop any earlier camera move first, so its 'moveend' can't be mistaken for this flight's end.
  map.stop()
  return new Promise<void>((resolve) => {
    map.flyTo({ ...options, essential: true })
    map.once('moveend', () => resolve())
  })
}

/** Glowing India border from the OpenStreetMap boundary data already loaded for the map. */
function addIndiaOutline(map: MlMap) {
  // Low-zoom map data has no country names, so we trace land borders + coastlines in view.
  // Zoomed onto south India, that outline is India's.
  if (map.getLayer('intro-india')) return
  const fade = { duration: 1400, delay: 0 }
  const borders: maplibregl.FilterSpecification = ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]]
  const ocean: maplibregl.FilterSpecification = ['==', ['get', 'class'], 'ocean']
  const add = (id: string, layer: string, filter: maplibregl.FilterSpecification, width: number, blur: number) =>
    map.addLayer({
      id,
      type: 'line',
      source: 'osm',
      'source-layer': layer,
      filter,
      paint: { 'line-color': TEAL, 'line-width': width, 'line-blur': blur, 'line-opacity': 0, 'line-opacity-transition': fade },
    })
  add('intro-india-glow', 'boundary', borders, 9, 6)
  add('intro-india', 'boundary', borders, 2, 0)
  add('intro-coast-glow', 'water', ocean, 8, 6)
  add('intro-coast', 'water', ocean, 1.6, 0)
}

const INDIA_LAYERS = ['intro-india-glow', 'intro-india', 'intro-coast-glow', 'intro-coast']

function setIndiaOpacity(map: MlMap, glow: number, line: number) {
  for (const id of INDIA_LAYERS) {
    if (map.getLayer(id)) map.setPaintProperty(id, 'line-opacity', id.endsWith('glow') ? glow : line)
  }
}

/** Animates the city outline "drawing itself" using a line gradient over the line's length. */
function drawCityOutline(map: MlMap, durationMs: number, isCancelled: () => boolean) {
  if (!map.getSource('intro-city')) {
    map.addSource('intro-city', {
      type: 'geojson',
      lineMetrics: true,
      data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: CITY_OUTLINE } },
    })
    map.addLayer({
      id: 'intro-city-glow',
      type: 'line',
      source: 'intro-city',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-width': 12, 'line-blur': 8, 'line-gradient': ['step', ['line-progress'], TEAL, 0.0001, 'rgba(0,0,0,0)'] },
    })
    map.addLayer({
      id: 'intro-city',
      type: 'line',
      source: 'intro-city',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-width': 3, 'line-gradient': ['step', ['line-progress'], TEAL, 0.0001, 'rgba(0,0,0,0)'] },
    })
  }
  return new Promise<void>((resolve) => {
    const start = performance.now()
    const frame = (now: number) => {
      if (isCancelled()) return resolve()
      const t = Math.min(1, (now - start) / durationMs)
      const eased = 1 - Math.pow(1 - t, 2)
      // Everything before `eased` along the line is teal; the rest is still invisible.
      const gradient: maplibregl.ExpressionSpecification = [
        'step',
        ['line-progress'],
        TEAL,
        Math.min(Math.max(eased, 0.0001), 1),
        t >= 1 ? TEAL : 'rgba(0,0,0,0)',
      ]
      map.setPaintProperty('intro-city', 'line-gradient', gradient)
      map.setPaintProperty('intro-city-glow', 'line-gradient', gradient)
      if (t < 1) requestAnimationFrame(frame)
      else resolve()
    }
    requestAnimationFrame(frame)
  })
}

/** Removes everything the intro added to the map. */
export function cleanUpIntro(map: MlMap) {
  for (const id of ['intro-city', 'intro-city-glow', ...INDIA_LAYERS]) if (map.getLayer(id)) map.removeLayer(id)
  if (map.getSource('intro-city')) map.removeSource('intro-city')
  document.querySelectorAll('.lake-pin.intro-reveal').forEach((el) => el.classList.remove('intro-reveal'))
}

function Clouds({ parted, fast }: { parted: boolean; fast: boolean }) {
  // Two banks of procedural clouds that overlap in the middle with soft, feathered edges.
  const half = (side: 'left' | 'right') => (
    <motion.div
      aria-hidden="true"
      className="absolute inset-y-0 w-[62%] will-change-transform"
      style={{
        ...(side === 'left' ? { left: 0 } : { right: 0 }),
        WebkitMaskImage: `linear-gradient(to ${side === 'left' ? 'right' : 'left'}, #000 72%, transparent 100%)`,
        maskImage: `linear-gradient(to ${side === 'left' ? 'right' : 'left'}, #000 72%, transparent 100%)`,
      }}
      initial={false}
      animate={{ x: parted ? (side === 'left' ? '-110%' : '110%') : '0%', opacity: parted ? 0.4 : 1 }}
      transition={{ duration: fast ? 0.6 : 1.6, ease: [0.65, 0, 0.35, 1] }}
    >
      <svg className="h-full w-full" preserveAspectRatio="none">
        <defs>
          <filter id={`cloud-${side}`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.0045 0.007" numOctaves="6" seed={side === 'left' ? 4 : 11} />
            <feColorMatrix values="0 0 0 0 0.97  0 0 0 0 0.98  0 0 0 0 1  0 0 0 3.2 -0.9" />
          </filter>
          <filter id={`cloud-shade-${side}`} x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves="4" seed={side === 'left' ? 21 : 33} />
            <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.62  0 0 0 0 0.7  0 0 0 2.4 -1.1" />
          </filter>
        </defs>
        {/* soft white base so the bank feels thick, then puffy texture, then grey shading */}
        <rect width="100%" height="100%" fill="#e8eef3" opacity="0.55" />
        <rect width="100%" height="100%" filter={`url(#cloud-${side})`} />
        <rect width="100%" height="100%" filter={`url(#cloud-shade-${side})`} opacity="0.45" />
      </svg>
    </motion.div>
  )
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {half('left')}
      {half('right')}
    </div>
  )
}

export function Intro({ map, animated, onEnter }: Props) {
  const [phase, setPhase] = useState<Phase>(animated ? 'clouds' : 'ready')
  const cancelled = useRef(false)
  const started = useRef(false)
  const pace = useRef(1)
  const [fast, setFast] = useState(false)

  // Scroll, swipe, or press Space / arrow down to fast-forward the intro.
  useEffect(() => {
    if (!animated) return
    const fastForward = () => {
      if (pace.current !== 1) return
      pace.current = 0.25
      setFast(true)
      // End the current camera move where it is; the next one starts from there, much quicker.
      if (map?.isMoving()) map.stop()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'PageDown') fastForward()
    }
    window.addEventListener('wheel', fastForward, { passive: true })
    window.addEventListener('touchmove', fastForward, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('wheel', fastForward)
      window.removeEventListener('touchmove', fastForward)
      window.removeEventListener('keydown', onKey)
    }
  }, [animated, map])

  // Run the timeline once the map exists.
  useEffect(() => {
    if (!animated || !map || started.current) return
    started.current = true
    const stop = () => cancelled.current
    // Durations shrink when the person fast-forwards (pace 1 = normal, 0.25 = 4x faster).
    const ms = (n: number) => n * pace.current
    // A pause that ends early if the person fast-forwards part-way through it.
    const wait = (n: number) =>
      new Promise<void>((resolve) => {
        let left = n
        const tick = () => {
          left -= 50 / pace.current
          if (left <= 0 || cancelled.current) resolve()
          else setTimeout(tick, 50)
        }
        setTimeout(tick, 50)
      })
    let target: maplibregl.Marker | null = null

    ;(async () => {
      // Timings are kept short (about 10 s) and shrink further when the person scrolls (see fastForward).
      // 1. Let the globe load under the clouds.
      await Promise.race([new Promise((r) => map.once('idle', r)), wait(2500)])
      await wait(200)
      if (stop()) return

      // 2. Clouds part, title appears; the globe turns a little.
      setPhase('title')
      map.easeTo({ center: [78.5, 17], zoom: 2.1, duration: ms(1800) })
      await wait(1900)
      if (stop()) return

      // 3a. Globe -> south India; the India border glows.
      setPhase('flying')
      addIndiaOutline(map)
      // Wait one frame so the fade-in transition has a starting point.
      requestAnimationFrame(() => setIndiaOpacity(map, 0.8, 1))
      await flyAndWait(map, { center: [78.2, 14.2], zoom: 4.4, pitch: 20, duration: ms(2200), curve: 1.6 })
      if (stop()) return

      // 3b. Pulsing target on Bengaluru, then the final zoom in.
      const el = document.createElement('div')
      el.className = 'intro-target'
      target = new maplibregl.Marker({ element: el }).setLngLat(CITY_CENTRE).addTo(map)
      await wait(400)
      if (stop()) return
      setIndiaOpacity(map, 0, 0)
      const camera = map.cameraForBounds(CITY_VIEW_BOUNDS, { padding: 60 })
      await flyAndWait(map, { center: camera?.center ?? CITY_CENTRE, zoom: camera?.zoom ?? 10.5, pitch: 0, duration: ms(2600), curve: 1.8 })
      target.remove()
      target = null
      if (stop()) return

      // 4. The city outline draws itself while 5 lake pins drop in.
      setPhase('drawing')
      const drawing = drawCityOutline(map, ms(1500), stop)
      for (const id of INTRO_LAKES) {
        await wait(200)
        if (stop()) return
        document.querySelector(`.lake-pin[data-lake="${id}"]`)?.classList.add('intro-reveal')
      }
      await drawing
      if (stop()) return
      // 5. Welcome card.
      setPhase('ready')
    })()

    return () => {
      target?.remove()
    }
  }, [animated, map])

  const finish = () => {
    cancelled.current = true
    map?.stop()
    try {
      localStorage.setItem(INTRO_SEEN_KEY, '1')
    } catch {
      /* private mode: the intro will just play again next time */
    }
    onEnter()
  }

  // Keyboard: Escape skips, like the button.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map])

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-50"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.9 } }}
      role="dialog"
      aria-label="Welcome to LakeWatch Bengaluru"
    >
      {/* Darken the edges like a lens, so text stays readable over the imagery */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(2,6,10,.65)_100%)]" />

      {animated && <Clouds parted={phase !== 'clouds'} fast={fast} />}

      <AnimatePresence>
        {phase === 'title' && (
          <motion.h1
            key="title"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.8, delay: 0.3 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.8 } }}
            className="absolute inset-x-0 top-[16%] px-6 text-center font-display text-3xl font-bold text-white [text-shadow:0_4px_24px_rgba(0,0,0,.7)] sm:text-5xl"
          >
            Watch Bengaluru&apos;s lakes <span className="text-accent">from space</span>
          </motion.h1>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {phase === 'ready' && (
          <motion.div
            key="ready"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, transition: { duration: animated ? 0.9 : 0 } }}
            className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col items-center gap-5 bg-gradient-to-t from-[#02060a]/90 via-[#02060a]/55 to-transparent px-6 pt-24 pb-[9%] text-center"
          >
            <div>
              <p className="font-display text-4xl font-bold text-white [text-shadow:0_4px_24px_rgba(0,0,0,.8)] sm:text-6xl">
                Bengaluru, <span className="text-accent">India</span>
              </p>
              <p className="mt-2 text-sm text-teal-50/85 [text-shadow:0_2px_10px_rgba(0,0,0,.8)] sm:text-base">
                The health of the city&apos;s lakes, seen from space.
              </p>
            </div>
            <button
              type="button"
              onClick={finish}
              autoFocus
              className="rounded-full bg-good px-8 py-3.5 text-lg font-semibold text-ink-950 shadow-[0_10px_40px_rgba(34,197,94,.45)] transition hover:scale-[1.03] hover:brightness-110"
            >
              Enter LakeWatch
            </button>
            {!animated && (
              <a
                href="/?intro=play"
                className="text-sm text-teal-50/80 underline decoration-dotted underline-offset-4 hover:text-white"
              >
                ▶ Watch the intro animation
                <span className="block text-[11px] text-teal-50/55 no-underline">
                  Skipped because your device is set to reduce motion
                </span>
              </a>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {phase !== 'ready' && (
        <p
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 bottom-8 flex justify-center px-6 text-sm text-white/80 [text-shadow:0_2px_8px_rgba(0,0,0,.8)]"
        >
          <span className="flex items-center gap-2 rounded-full bg-black/35 px-4 py-1.5 backdrop-blur">
            <motion.svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
              animate={fast ? { x: [0, 4, 0] } : { y: [0, 4, 0] }}
              transition={{ duration: fast ? 0.5 : 1.4, repeat: Infinity }}
            >
              {fast ? (
                <path d="M4 6l7 6-7 6zM13 6l7 6-7 6z" fill="currentColor" />
              ) : (
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              )}
            </motion.svg>
            {fast ? 'Fast-forwarding…' : 'Scroll or swipe to speed up'}
          </span>
        </p>
      )}

      {phase !== 'ready' && (
        <button
          type="button"
          onClick={finish}
          className="pointer-events-auto absolute top-5 right-5 rounded-full border border-white/30 bg-black/40 px-4 py-2 text-sm font-medium text-white backdrop-blur hover:bg-black/60"
        >
          Skip intro →
        </button>
      )}
    </motion.div>
  )
}
