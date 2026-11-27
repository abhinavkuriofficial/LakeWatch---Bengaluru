# LakeWatch Bengaluru

Bengaluru's lakes, seen from space. A friendly public map that shows how each lake is doing.

> **Status: Stage 2 of 6 (map, pins and search).** All lake numbers are **sample data**, not satellite measurements yet.

## Build stages

| # | Stage | Status |
|---|-------|--------|
| 1 | Project scaffold (React, Vite, TypeScript, Tailwind, Framer Motion) | Done |
| 2 | Map, condition pins, legend, map controls, lake search | Done |
| 3 | Lake panel with seed data (photos, weather, water area chart, quality, before/after) | Next |
| 4 | Login, sign up, photo reports, moderation, `/admin` (Supabase) | Later |
| 5 | Intro sequence (globe to Bengaluru) | Later |
| 6 | Real satellite pipeline (Google Earth Engine) | Later |

## How to run it on your computer (Windows)

1. Install **Node.js LTS** from <https://nodejs.org> (keep the default options).
2. Open **PowerShell** in this folder. In File Explorer, open the folder, click the address bar, type `powershell` and press Enter.
3. Download the code libraries (only needed once, or after `package.json` changes):

   ```powershell
   npm install
   ```

4. Start the app:

   ```powershell
   npm run dev
   ```

5. Open <http://localhost:5173> in your browser. Keep the PowerShell window open while you use the app; press `Ctrl + C` in it to stop.

To make a production build (what gets deployed): `npm run build`.

## Project layout

```
src/
  App.tsx                 page layout (top bar, map, search, legend, panel, footer)
  components/
    TopBar.tsx            logo, Map/Lakes/About pills, Login/Sign Up
    MapView.tsx           MapLibre map, city outline, lake shapes, pins, flyTo, 3D
    MapControls.tsx       3D toggle, zoom, locate me
    SearchBox.tsx         type-ahead lake search (keyboard friendly)
    Legend.tsx            condition dots, NDVI bar
    LakePreview.tsx       small lake card (replaced by the full panel in stage 3)
  data/
    lakes.ts              12 Bengaluru lakes, SAMPLE numbers
    geo.ts                approximate city outline, stand-in lake shapes
  types.ts                types matching the planned Supabase tables
```

## Data and placeholders

| What | Now | Later |
|------|-----|-------|
| Lake numbers | Sample values in `src/data/lakes.ts` | Earth Engine pipeline results in Supabase |
| Lake positions | Approximate centre points | OpenStreetMap lake polygons |
| City outline | Hand-drawn approximate BBMP outline | Official BBMP boundary |
| Lake shapes | Circles sized from sample area | OpenStreetMap polygons |
| Basemap | Sentinel-2 cloudless 2021 by EOX + OSM labels (CARTO) | Our own pre-rendered Sentinel-2 tiles + NDVI overlay |

## Data sources and credits

- Satellite imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2021), <https://s2maps.eu>
- Map labels: © OpenStreetMap contributors, © CARTO
- Weather (stage 3): Open-Meteo
- Photos (stage 3): Wikimedia Commons
