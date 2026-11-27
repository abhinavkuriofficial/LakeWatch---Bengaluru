# LakeWatch satellite pipeline

Turns free Sentinel-2 satellite photos into the numbers shown in the app. Runs on your computer, not on the website.

| Step | Script | Needs | Makes |
|------|--------|-------|-------|
| 1 | `step1_fetch_osm_lakes.py` | nothing | Real lake outlines from OpenStreetMap (`out/lake_outlines.geojson`, `src/data/lake-outlines.json`) |
| 2 | `step2_earth_engine.py` | Earth Engine account | Water area 2019–2025, algae, turbidity, colour, condition (`out/lake_stats.json`), greenness overlay (`public/overlays/`), before/after crops (`public/satellite/`) |
| 3 | `step3_load_supabase.py` | Supabase secret key | Loads everything into Supabase and marks "Refresh satellite data" requests as done |

Run all three: `python pipeline/run_all.py`

## One-time setup (Windows)

1. Install the Earth Engine library:
   ```powershell
   python -m pip install -r pipeline/requirements.txt
   ```
2. Sign in to Earth Engine (opens your browser):
   ```powershell
   python -c "import ee; ee.Authenticate()"
   ```
3. Copy `pipeline/.env.example` to `pipeline/.env` and fill in:
   - `EE_PROJECT`: your Google Cloud project id
   - `SUPABASE_URL`: same as in `.env.local`
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase > Project Settings > API Keys > **secret** key. Keep it private. `pipeline/.env` is never uploaded to GitHub.
4. In Supabase SQL Editor, run `supabase/stage6.sql` once.

## Method (short)

- Season: January to May of each year (fewest clouds), cloud and shadow pixels removed with SCL and s2cloudless, then median.
- Water: MNDWI = (B3 − B11) / (B3 + B11) > 0 inside the lake outline + 30 m.
- Algae: NDCI = (B5 − B4) / (B5 + B4). Below 0 Low, 0 to 0.1 Moderate, above 0.1 High.
- Turbidity: NDTI = (B4 − B3) / (B4 + B3). Below −0.15 Clear, −0.15 to 0 Moderate, above 0 Murky.
- Condition: stress points rule (see `common.py` and the app's /docs page).

The full explanation for the public is on the app's **/docs** page.
