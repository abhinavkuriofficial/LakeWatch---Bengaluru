import { useEffect, useRef, useState } from 'react'
import maplibregl, { type Map as MlMap, type StyleSpecification } from 'maplibre-gl'
import type { Lake } from '../types'
import { CITY_CENTRE, MAX_BOUNDS, cityBoundary, isInsideBengaluru, lakeShapes } from '../data/geo'
import { CONDITION_COLOUR, prefersReducedMotion } from '../lib/ui'
import { SAFETY_LABEL, safetyLevel } from '../lib/safety'
import { MapControls } from './MapControls'

interface Props {
  lakes: Lake[]
  selectedId: string | null
  onSelect: (lake: Lake) => void
  onNotice: (msg: string) => void
  /** Pixels of map hidden behind the right-hand panel, so flyTo centres the lake in the visible part. */
  rightInset: number
  bottomInset: number
  /** Start zoomed out on a globe for the intro sequence (read once, when the map is created). */
  intro?: boolean
  /** Hides the map's own buttons and loading cover while the intro plays. */
  chromeHidden?: boolean
  /** Called once our layers exist, so the intro can drive the camera. */
  onMap?: (map: MlMap) => void
  /** Show the NDVI greenness overlay (made by the satellite pipeline). */
  ndviOn?: boolean
  /** Tells the page whether a greenness overlay exists, and for which season. */
  onNdviInfo?: (info: NdviInfo | null) => void
}

export interface NdviInfo {
  year: number
  season: string
  coordinates: [[number, number], [number, number], [number, number], [number, number]]
}

/** Adds the greenness (NDVI) image from public/overlays if the pipeline has produced one. */
async function addNdviOverlay(map: MlMap): Promise<NdviInfo | null> {
  try {
    const res = await fetch('/overlays/ndvi.json', { cache: 'no-cache' })
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null
    const info = (await res.json()) as NdviInfo
    if (map.getSource('ndvi')) return info
    map.addSource('ndvi', { type: 'image', url: `/overlays/ndvi.png?v=${info.year}`, coordinates: info.coordinates })
    map.addLayer(
      { id: 'ndvi', type: 'raster', source: 'ndvi', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.6, 'raster-fade-duration': 300 } },
      'roads-major',
    )
    return info
  } catch {
    return null
  }
}

/** The camera the dashboard starts with: the whole city in view. */
export const CITY_VIEW_BOUNDS: [[number, number], [number, number]] = [
  [77.46, 12.83],
  [77.79, 13.15],
]

/** Switch the map from "intro" mode to the normal dashboard: limits, layers and pins. */
export function enterDashboardMode(map: MlMap, container: HTMLElement | null, animate: boolean) {
  container?.classList.remove('intro-mode')
  for (const id of ['city-glow', 'city-line', 'lake-fill', 'lake-outline']) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible')
  }
  map.setMinZoom(9.5)
  map.setMaxBounds(MAX_BOUNDS)
  const camera = map.cameraForBounds(CITY_VIEW_BOUNDS, { padding: 40 })
  if (camera) {
    if (animate) map.easeTo({ ...camera, pitch: 0, bearing: 0, duration: 1200 })
    else map.jumpTo({ ...camera, pitch: 0, bearing: 0 })
  }
}

const STYLE: StyleSpecification = {
  version: 8,
  sources: {
    // Sentinel-2 cloud-free composite (EOX). Replaced by our own pre-rendered tiles in the pipeline stage.
    satellite: {
      type: 'raster',
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/{z}/{y}/{x}.jpg'],
      tileSize: 256,
      maxzoom: 15,
      attribution:
        '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless by EOX</a> (contains modified Copernicus Sentinel data 2021)',
    },
    // Sentinel-2 pixels are 10 m wide, so it turns blurry when zoomed in close.
    // Above zoom 13 we fade to sharper aerial imagery (Esri World Imagery, ~0.5 m in Bengaluru).
    sharp: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Close-up imagery &copy; Esri, Maxar, Earthstar Geographics',
    },
    // OpenStreetMap roads and place names (OpenFreeMap vector tiles, no API key needed).
    osm: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    },
  },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  // A real 3D Earth when zoomed out (used by the intro); it flattens to a normal map when zoomed in.
  projection: { type: 'globe' },
  sky: {
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
  },
  layers: [
    { id: 'bg', type: 'background', paint: { 'background-color': '#0b1f1a' } },
    // Fast base layer from Esri's global CDN: the globe appears quickly, and at city zoom it fills in
    // underneath while the slower Sentinel-2 composite (drawn on top) is still loading.
    {
      id: 'globe-imagery',
      type: 'raster',
      source: 'sharp',
      paint: { 'raster-fade-duration': 0, 'raster-brightness-max': 0.92 },
    },
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      minzoom: 6,
      paint: {
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 0, 7.5, 1],
        'raster-saturation': 0.15,
        'raster-contrast': 0.08,
        'raster-brightness-max': 0.92,
      },
    },
    {
      id: 'sharp',
      type: 'raster',
      source: 'sharp',
      minzoom: 12.5,
      paint: {
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0, 13.5, 1],
        'raster-brightness-max': 0.92,
        'raster-fade-duration': 200,
      },
    },
    {
      id: 'roads-major',
      type: 'line',
      source: 'osm',
      'source-layer': 'transportation',
      filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
      paint: {
        'line-color': '#f8e7b5',
        'line-opacity': 0.45,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 14, 2.2],
      },
    },
    {
      id: 'roads-minor',
      type: 'line',
      source: 'osm',
      'source-layer': 'transportation',
      minzoom: 13,
      filter: ['in', ['get', 'class'], ['literal', ['secondary', 'tertiary']]],
      paint: { 'line-color': '#ffffff', 'line-opacity': 0.3, 'line-width': 1 },
    },
    {
      id: 'place-labels',
      type: 'symbol',
      source: 'osm',
      'source-layer': 'place',
      minzoom: 11.5,
      filter: ['in', ['get', 'class'], ['literal', ['suburb', 'neighbourhood', 'quarter']]],
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 10, 15, 13],
      },
      paint: { 'text-color': '#e6f4f1', 'text-halo-color': 'rgba(6,18,15,.85)', 'text-halo-width': 1.4 },
    },
  ],
}

function pinSvg(colour: string) {
  return `
    <svg width="30" height="40" viewBox="0 0 30 40" aria-hidden="true">
      <path d="M15 1C7.3 1 1.5 6.9 1.5 14.3 1.5 24.5 15 39 15 39s13.5-14.5 13.5-24.7C28.5 6.9 22.7 1 15 1z"
        fill="${colour}" stroke="#ffffff" stroke-width="2"/>
      <path d="M8.5 15.5c1.6-1.9 3.3-1.9 4.9 0s3.3 1.9 4.9 0 2.3-1.6 3.2-1" fill="none" stroke="#fff"
        stroke-width="2" stroke-linecap="round"/>
    </svg>`
}

export function MapView({
  lakes,
  selectedId,
  onSelect,
  onNotice,
  rightInset,
  bottomInset,
  intro = false,
  chromeHidden = false,
  onMap,
  ndviOn = false,
  onNdviInfo,
}: Props) {
  const onNdviInfoRef = useRef(onNdviInfo)
  onNdviInfoRef.current = onNdviInfo
  const wrapperRef = useRef<HTMLDivElement>(null)
  const lakesRef = useRef(lakes)
  const markers = useRef(new Map<string, maplibregl.Marker>())
  const onMapRef = useRef(onMap)
  onMapRef.current = onMap
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const pinEls = useRef(new Map<string, HTMLButtonElement>())
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const [is3D, setIs3D] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [ready, setReady] = useState(false)

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      maxZoom: 17,
      attributionControl: { compact: true },
      maxPitch: 70,
      ...(intro
        ? // Intro: the whole Earth, centred on India. Limits are added when the dashboard starts.
          { center: [80, 18] as [number, number], zoom: 1.6, minZoom: 0 }
        : {
            center: CITY_CENTRE,
            zoom: 10.6,
            bounds: CITY_VIEW_BOUNDS,
            fitBoundsOptions: { padding: 40 },
            minZoom: 9.5,
            maxBounds: MAX_BOUNDS,
          }),
    })
    mapRef.current = map
    // Handy for debugging in the browser console while developing (never in the live site).
    if (import.meta.env.DEV) (window as unknown as { __lakewatchMap: MlMap }).__lakewatchMap = map
    if (intro) wrapperRef.current?.classList.add('intro-mode')

    map.addControl(new maplibregl.ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-left')

    map.on('error', (e) => {
      // Tile hiccups are normal; only flag errors that stop the map from showing at all.
      if (!map.loaded() && /style|Failed to fetch/i.test(String(e.error?.message))) setLoadError(true)
    })

    map.once('load', () => setReady(true))
    // Never leave people staring at a spinner: show whatever has loaded after 8 s.
    const readyFallback = setTimeout(() => setReady(true), 8000)
    map.once('remove', () => clearTimeout(readyFallback))
    // Draw our own layers as soon as the style is ready, without waiting for every satellite tile.
    map.once('style.load', () => {
      map.addSource('city', { type: 'geojson', data: cityBoundary })
      map.addLayer({
        id: 'city-glow',
        type: 'line',
        source: 'city',
        paint: { 'line-color': '#ffffff', 'line-width': 10, 'line-opacity': 0.25, 'line-blur': 5 },
      })
      map.addLayer({
        id: 'city-line',
        type: 'line',
        source: 'city',
        paint: { 'line-color': '#ffffff', 'line-width': 2.5, 'line-opacity': 0.95 },
      })

      map.addSource('lakes', { type: 'geojson', data: lakeShapes(lakesRef.current), promoteId: 'id' })
      map.addLayer({
        id: 'lake-fill',
        type: 'fill',
        source: 'lakes',
        paint: {
          'fill-color': '#2dd4bf',
          'fill-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 0.55, 0.32],
        },
      })
      map.addLayer({
        id: 'lake-outline',
        type: 'line',
        source: 'lakes',
        paint: {
          'line-color': '#99f6e4',
          'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 2.5, 1.2],
        },
      })
      map.on('click', 'lake-fill', (e) => {
        const id = e.features?.[0]?.properties?.id
        const lake = lakesRef.current.find((l) => l.id === id)
        if (lake) onSelectRef.current(lake)
      })
      map.on('mouseenter', 'lake-fill', () => (map.getCanvas().style.cursor = 'pointer'))
      map.on('mouseleave', 'lake-fill', () => (map.getCanvas().style.cursor = ''))

      if (intro) {
        // The intro reveals these itself, step by step.
        for (const id of ['city-glow', 'city-line', 'lake-fill', 'lake-outline']) map.setLayoutProperty(id, 'visibility', 'none')
      }
      onMapRef.current?.(map)
      addNdviOverlay(map).then((info) => onNdviInfoRef.current?.(info))
    })

    // City name label in the middle.
    const cityLabel = document.createElement('div')
    cityLabel.className =
      'city-label pointer-events-none font-display text-2xl font-bold tracking-wide text-white/90 [text-shadow:0_2px_10px_rgba(0,0,0,.8)]'
    cityLabel.innerHTML = '<span>Bengaluru</span>'
    new maplibregl.Marker({ element: cityLabel }).setLngLat([77.555, 12.975]).addTo(map)

    return () => {
      pinEls.current.clear()
      markers.current.clear()
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // One teardrop pin per lake, coloured by condition. Re-drawn when the lake data changes
  // (the map starts with the built-in list and swaps in the database numbers when they arrive).
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    lakesRef.current = lakes
    for (const lake of lakes) {
      const colour = CONDITION_COLOUR[lake.condition]
      let el = pinEls.current.get(lake.id)
      if (!el) {
        el = document.createElement('button')
        el.type = 'button'
        el.className = 'lake-pin'
        el.dataset.lake = lake.id
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          const current = lakesRef.current.find((l) => l.id === lake.id)
          if (current) onSelectRef.current(current)
        })
        pinEls.current.set(lake.id, el)
        markers.current.set(lake.id, new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(lake.centroid).addTo(map))
      } else {
        markers.current.get(lake.id)?.setLngLat(lake.centroid)
      }
      el.style.color = colour
      const safety = safetyLevel(lake)
      el.setAttribute('aria-label', `${lake.name}, ${lake.locality}. Condition: ${lake.condition}. Safety: ${SAFETY_LABEL[safety].en}`)
      // Caution / danger lakes get a small "!" badge so warnings stand out on the map.
      const warn = safety === 'safe' ? '' : `<span class="pin-warn pin-warn--${safety}" aria-hidden="true">!</span>`
      el.innerHTML = `${pinSvg(colour)}${warn}<span class="pin-pulse"></span><span class="pin-chip">${lake.name}</span>`
    }
    const source = map.getSource('lakes') as maplibregl.GeoJSONSource | undefined
    source?.setData(lakeShapes(lakes))
  }, [lakes])

  // Fly to the selected lake and highlight it.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    pinEls.current.forEach((el, id) => el.classList.toggle('is-active', id === selectedId))

    const setSelectedState = () => {
      if (!map.getSource('lakes')) return
      for (const lake of lakes) map.setFeatureState({ source: 'lakes', id: lake.id }, { selected: lake.id === selectedId })
    }
    if (map.getSource('lakes')) setSelectedState()
    else map.once('idle', setSelectedState)

    const lake = lakes.find((l) => l.id === selectedId)
    if (!lake) return
    const camera = {
      center: lake.centroid,
      zoom: lake.area_ha_latest > 150 ? 13.6 : 14.6,
      pitch: is3D ? 60 : 35,
      bearing: is3D ? -20 : 0,
      padding: { top: 80, bottom: 40 + bottomInset, left: 40, right: 40 + rightInset },
    }
    if (prefersReducedMotion()) map.jumpTo(camera)
    else map.flyTo({ ...camera, speed: 0.9, curve: 1.5, essential: true, easing: (t) => 1 - Math.pow(1 - t, 3) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  // Greenness overlay on/off.
  useEffect(() => {
    const map = mapRef.current
    if (map?.getLayer('ndvi')) map.setLayoutProperty('ndvi', 'visibility', ndviOn ? 'visible' : 'none')
  }, [ndviOn])

  const toggle3D = () => {
    const map = mapRef.current
    if (!map) return
    const next = !is3D
    setIs3D(next)
    map.easeTo({ pitch: next ? 60 : 0, bearing: next ? -20 : 0, duration: prefersReducedMotion() ? 0 : 900 })
  }

  const locate = () => {
    if (!('geolocation' in navigator)) {
      onNotice('Your browser cannot share your location.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here: [number, number] = [pos.coords.longitude, pos.coords.latitude]
        if (!isInsideBengaluru(here)) {
          onNotice('You seem to be outside Bengaluru, so the map stays on the city.')
          return
        }
        const dot = document.createElement('div')
        dot.className = 'h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-[0_0_0_6px_rgba(14,165,233,.3)]'
        new maplibregl.Marker({ element: dot }).setLngLat(here).addTo(mapRef.current!)
        mapRef.current?.flyTo({ center: here, zoom: 14, essential: true })
      },
      () => onNotice('Location permission was not given, so we could not find you.'),
      { enableHighAccuracy: false, timeout: 10_000 },
    )
  }

  return (
    <div ref={wrapperRef} className="absolute inset-0">
      <div ref={containerRef} className="h-full w-full" role="region" aria-label="Map of Bengaluru lakes" />
      {!ready && !loadError && !chromeHidden && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink-900" role="status">
          <div className="flex flex-col items-center gap-3 text-sm text-teal-50/75">
            <span className="h-10 w-10 animate-spin rounded-full border-2 border-teal-300/25 border-t-accent" />
            Loading satellite map of Bengaluru…
          </div>
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 grid place-items-center bg-ink-950/80 p-6 text-center">
          <div className="glass max-w-sm rounded-[20px] p-5">
            <p className="font-display text-lg font-bold">The map could not load</p>
            <p className="mt-1 text-sm text-teal-50/75">Check your internet connection and refresh the page.</p>
          </div>
        </div>
      )}
      <div
        className={'absolute top-3 right-3 z-10 transition-opacity duration-700 ' + (chromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100')}
        style={{ marginRight: rightInset }}
      >
        <MapControls
          is3D={is3D}
          onToggle3D={toggle3D}
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onLocate={locate}
        />
      </div>
    </div>
  )
}
