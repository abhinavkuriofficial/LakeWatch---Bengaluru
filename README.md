# LakeWatch Bengaluru

Bengaluru's lakes, seen from space. A friendly public map that shows how each lake is doing.

> **Status: Stage 3 of 6 (lake panel).** All lake numbers are **sample data**, not satellite measurements yet.

## Build stages

| # | Stage | Status |
|---|-------|--------|
| 1 | Project scaffold (React, Vite, TypeScript, Tailwind, Framer Motion) | Done |
| 2 | Map, condition pins, legend, map controls, lake search | Done |
| 3 | Lake panel with seed data (photos, weather, water area chart, quality, before/after) | Done |
| 4 | Login, sign up, photo reports, moderation, `/admin` (Supabase) | Next |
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
| Basemap | Sentinel-2 cloudless 2021 by EOX, Esri imagery when zoomed in, OSM roads and labels (OpenFreeMap) | Our own pre-rendered Sentinel-2 tiles + NDVI overlay |
| Before/after images | EOX Sentinel-2 cloudless 2019 and 2025 | Our own pipeline crops |

## Data sources and credits

- Satellite imagery: Sentinel-2 cloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data), <https://s2maps.eu>
- Close-up imagery: Esri, Maxar, Earthstar Geographics (check the licence and get a free ArcGIS key before a public launch)
- Roads and labels: © OpenStreetMap contributors, served by OpenFreeMap
- Weather: Open-Meteo (cached 30 minutes per lake)
- Photos: Wikimedia Commons (author and licence shown on every photo)


## Citizen photo reports (demo)

Open `/reports` (menu: **Reports**). This is a **demo with fake data**: 8 sample reports with placeholder pictures and made-up users.
Anyone can "log in" with any name/email, upload a photo with lake, category (Garbage / Foam / Encroachment) and description, and
every report shows **"Uploaded by name &lt;email&gt;, date, user id"** plus a "Who uploaded what" count. New uploads are stored only in
the browser's localStorage. Nothing is sent to Supabase. Code: `src/reports/`.

**Real version (next step):** log in with Supabase Auth, save each report in a `reports` table with `user_id = auth.uid()`,
put photos in a private Storage bucket under `<user_id>/...`, and use row-level security so people can only insert/delete their
own rows while admins moderate. (The existing `ReportModal` + `ModerationQueue` already follow this pattern.)

## Who sent a report (admin only)

Every photo report now records the sender's account (email), IP address and device. Admins see this on `/admin` in the moderation queue. The IP and device are filled in by the database itself when the report is saved, so a visitor can't fake them. Ordinary visitors can't read these columns.
The **Audit log** tab on `/admin` lists who did what and when (report sent, approved, rejected, deleted, sender details viewed), with IP and device. Nobody can edit it.

One-time setup: run `supabase/report-senders.sql` in Supabase > SQL Editor.
