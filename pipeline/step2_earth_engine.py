"""STEP 2: measure every lake from Sentinel-2 with Google Earth Engine.

For each lake (outline from step 1) and each year 2019..2025 it computes:
  * water area (MNDWI > 0 inside the outline, with clouds and shadows removed)
and for the most recent dry season:
  * algae level   from NDCI  (chlorophyll proxy)
  * turbidity     from NDTI  (cloudiness / silt proxy)
  * water colour  from the lake's average colour
  * condition     Good / Fair / Poor (rule in common.py)
It also saves:
  * public/overlays/ndvi.png (+ ndvi.json)    greenness map of Bengaluru for the map overlay
  * public/satellite/<lake>-<year>.png         2019 and 2025 crops for the before/after slider

Output: pipeline/out/lake_stats.json   (step 3 loads it into Supabase)

Run:  python pipeline/step2_earth_engine.py
Needs: pip install earthengine-api ; earthengine authenticate ; EE_PROJECT in pipeline/.env
"""
import datetime as dt
import json
import os
import urllib.request

from common import OUT, PUBLIC, load_env, need, rate_condition
from lakes_config import BBOX, LAKES, YEARS

load_env()
try:
    import ee
except ImportError:
    raise SystemExit("Earth Engine library missing. Run:  pip install -r pipeline/requirements.txt")

ee.Initialize(project=need("EE_PROJECT", "Add EE_PROJECT=<your Google Cloud project id> to pipeline/.env"))

# Dry season (January to May) has the fewest clouds over Bengaluru, so every year is compared fairly.
SEASON = ("01-01", "05-31")
CLOUD_PROB_MAX = 40  # s2cloudless probability (%) above which a pixel counts as cloud
SHORE_BUFFER_M = 30  # look slightly beyond the mapped outline in case the water has spread
INNER_BUFFER_M = -20  # for water quality, stay away from the muddy shoreline

S2 = ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
S2_CLOUDS = ee.ImageCollection("COPERNICUS/S2_CLOUD_PROBABILITY")
CITY = ee.Geometry.Rectangle([BBOX[1], BBOX[0], BBOX[3], BBOX[2]])


def masked_collection(start, end, region):
    """Sentinel-2 surface reflectance with clouds, shadows and snow removed (SCL + s2cloudless)."""
    s2 = S2.filterBounds(region).filterDate(start, end).filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 70))
    clouds = S2_CLOUDS.filterBounds(region).filterDate(start, end)
    joined = ee.ImageCollection(
        ee.Join.saveFirst("cloud_prob").apply(s2, clouds, ee.Filter.equals(leftField="system:index", rightField="system:index"))
    )

    def mask(img):
        scl = img.select("SCL")
        # SCL: 3 cloud shadow, 8/9 cloud, 10 cirrus, 11 snow, 1 saturated
        good = scl.neq(3).And(scl.neq(8)).And(scl.neq(9)).And(scl.neq(10)).And(scl.neq(11)).And(scl.neq(1))
        prob = ee.Image(img.get("cloud_prob")).select("probability")
        good = good.And(prob.lt(CLOUD_PROB_MAX))
        return img.updateMask(good).divide(10000).copyProperties(img, ["system:time_start"])

    return joined.map(mask)


def season_composite(year, region):
    start, end = f"{year}-{SEASON[0]}", f"{year}-{SEASON[1]}"
    return masked_collection(start, end, region).median()


def indices(img):
    mndwi = img.normalizedDifference(["B3", "B11"]).rename("MNDWI")  # water
    ndvi = img.normalizedDifference(["B8", "B4"]).rename("NDVI")  # greenness
    ndci = img.normalizedDifference(["B5", "B4"]).rename("NDCI")  # chlorophyll / algae
    ndti = img.normalizedDifference(["B4", "B3"]).rename("NDTI")  # turbidity
    return img.addBands([mndwi, ndvi, ndci, ndti])


# Thresholds tuned to the range seen across Bengaluru's lakes (all nutrient-rich), first version.
# Textbook cut-offs put every lake in the same class, which tells people nothing.
ALGAE_CUTS = (0.15, 0.35)  # NDCI: below = Low, between = Moderate, above = High
TURBIDITY_CUTS = (-0.30, -0.22)  # NDTI: below = Clear, between = Moderate, above = Murky


def classify_algae(ndci):
    return "Low" if ndci < ALGAE_CUTS[0] else "Moderate" if ndci < ALGAE_CUTS[1] else "High"


def classify_turbidity(ndti):
    return "Clear" if ndti < TURBIDITY_CUTS[0] else "Moderate" if ndti < TURBIDITY_CUTS[1] else "Murky"


def classify_colour(b2, b3, b5, ndci, ndti):
    if ndci >= ALGAE_CUTS[1]:
        return "Olive/Brown" if ndti >= TURBIDITY_CUTS[1] else "Green"
    if ndci >= ALGAE_CUTS[0] or b3 > b2:
        return "Greenish Blue"
    return "Blue"


def download(url, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url, timeout=300) as r:
        path.write_bytes(r.read())


def main():
    outlines = json.loads((OUT / "lake_outlines.geojson").read_text())["features"]
    by_id = {f["id"]: f for f in outlines}
    lakes = [l for l in LAKES if l["id"] in by_id]
    if not lakes:
        raise SystemExit("No outlines found. Run step 1 first:  python pipeline/step1_fetch_osm_lakes.py")

    feats = ee.FeatureCollection(
        [ee.Feature(ee.Geometry.MultiPolygon(by_id[l["id"]]["geometry"]["coordinates"]), {"id": l["id"]}) for l in lakes]
    )
    shore = feats.map(lambda f: f.buffer(SHORE_BUFFER_M))
    inner = feats.map(lambda f: f.buffer(INNER_BUFFER_M))
    region = feats.geometry().bounds().buffer(1000)

    # ---- 1. Water area per year -------------------------------------------------------------
    history = {l["id"]: {} for l in lakes}
    for year in YEARS:
        img = indices(season_composite(year, region))
        water_ha = img.select("MNDWI").gt(0).multiply(ee.Image.pixelArea()).divide(10_000).rename("ha")
        stats = water_ha.reduceRegions(collection=shore, reducer=ee.Reducer.sum(), scale=10).getInfo()
        for f in stats["features"]:
            history[f["properties"]["id"]][year] = round(f["properties"].get("sum") or 0, 2)
        print(f"  {year}: water area measured for {len(stats['features'])} lakes")

    # ---- 2. Water quality, latest dry season ------------------------------------------------
    latest_year = YEARS[-1]
    latest = indices(season_composite(latest_year, region))
    water_only = latest.updateMask(latest.select("MNDWI").gt(0))
    q = (
        water_only.select(["NDCI", "NDTI", "B2", "B3", "B5"])
        .reduceRegions(collection=inner, reducer=ee.Reducer.mean().combine(ee.Reducer.count(), sharedInputs=True), scale=10)
        .getInfo()
    )
    quality = {f["properties"]["id"]: f["properties"] for f in q["features"]}

    # ---- 3. Greenness (NDVI) overlay for the whole city ----------------------------------------
    ndvi = latest.select("NDVI").clip(CITY)
    ndvi_url = ndvi.getThumbURL(
        {
            "region": CITY,
            "dimensions": 2048,
            "crs": "EPSG:3857",
            "format": "png",
            "min": 0.0,
            "max": 0.7,
            "palette": ["c2703d", "e3b867", "d9e37a", "7cc35a", "1f7a3a"],
        }
    )
    download(ndvi_url, PUBLIC / "overlays" / "ndvi.png")
    s, w, n, e = BBOX
    (PUBLIC / "overlays" / "ndvi.json").write_text(
        json.dumps({"year": latest_year, "season": "January to May", "coordinates": [[w, n], [e, n], [e, s], [w, s]]})
    )
    print("  greenness overlay saved")

    # ---- 4. Before / after crops ------------------------------------------------------------
    crops = {}
    for year in (YEARS[0], latest_year):
        rgb = season_composite(year, region).select(["B4", "B3", "B2"])
        for l in lakes:
            box = ee.Feature(feats.filter(ee.Filter.eq("id", l["id"])).first()).geometry().bounds().buffer(350).bounds()
            url = rgb.getThumbURL({"region": box, "dimensions": 640, "crs": "EPSG:3857", "format": "png", "min": 0.0, "max": 0.3, "gamma": 1.3})
            rel = f"/satellite/{l['id']}-{year}.png"
            download(url, PUBLIC / rel.lstrip("/"))
            crops.setdefault(l["id"], {})[str(year)] = rel
    print("  before/after crops saved")

    # ---- 5. Put it together ----------------------------------------------------------------
    results = []
    for l in lakes:
        h = history[l["id"]]
        first, last = h[YEARS[0]], h[latest_year]
        qp = quality.get(l["id"], {})
        outline_ha = by_id[l["id"]]["properties"]["area_ha_osm"]
        water_pixels = qp.get("NDCI_count") or 0
        if water_pixels < 5 or last < 0.05 * outline_ha:
            # Almost no open water seen: the lake is dry or covered by weeds (e.g. water hyacinth).
            algae, turbidity, colour = "High", "Murky", "Green"
            note = "Little open water was visible from space; the surface is likely covered by weeds or dry."
        else:
            algae = classify_algae(qp["NDCI_mean"])
            turbidity = classify_turbidity(qp["NDTI_mean"])
            colour = classify_colour(qp["B2_mean"], qp["B3_mean"], qp["B5_mean"], qp["NDCI_mean"], qp["NDTI_mean"])
            note = None
        results.append(
            {
                "id": l["id"],
                "name": l["name"],
                "locality": l["locality"],
                "osm_id": by_id[l["id"]]["properties"]["osm_id"],
                "centroid": by_id[l["id"]]["properties"]["centroid"],
                "geometry": by_id[l["id"]]["geometry"],
                "area_history": {str(y): h[y] for y in YEARS},
                "area_ha_latest": last,
                "algae_level": algae,
                "turbidity": turbidity,
                "water_colour": colour,
                "condition": rate_condition([h[y] for y in YEARS], algae, turbidity),
                "indices": {k: qp.get(f"{k}_mean") for k in ("NDCI", "NDTI")},
                "note": note,
                "crops": crops.get(l["id"], {}),
            }
        )
        print(f"  {l['name']:<22} {last:7.1f} ha  {algae:<9} {turbidity:<9} {colour:<14} -> {results[-1]['condition']}")

    out = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "data_date": f"{latest_year}-{SEASON[1]}",
        "source": "Copernicus Sentinel-2 L2A (COPERNICUS/S2_SR_HARMONIZED) via Google Earth Engine",
        "lakes": results,
    }
    OUT.mkdir(exist_ok=True)
    (OUT / "lake_stats.json").write_text(json.dumps(out, indent=1))
    print(f"\nSaved {len(results)} lakes to {OUT / 'lake_stats.json'}")


if __name__ == "__main__":
    print(f"Measuring {len(LAKES)} lakes with Earth Engine (this takes a few minutes)…")
    main()
