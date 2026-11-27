"""STEP 1: real lake outlines from OpenStreetMap.

Downloads every named lake/reservoir inside Bengaluru from the Overpass API,
picks the best match for each lake in lakes_config.py, and writes
    pipeline/out/lake_outlines.geojson   (used by steps 2 and 3)
    src/data/lake-outlines.json          (so the app shows real shapes even without the database)

Run:  python pipeline/step1_fetch_osm_lakes.py      (no account needed)
"""
import json
import math
import pathlib
import time
import urllib.parse
import urllib.request

from lakes_config import BBOX, LAKES

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "out"
APP_DATA = ROOT.parent / "src" / "data" / "lake-outlines.json"
OVERPASS = "https://overpass-api.de/api/interpreter"

QUERY = f"""
[out:json][timeout:120];
(
  way["natural"="water"]["name"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  relation["natural"="water"]["name"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  way["water"~"lake|reservoir|pond"]["name"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
  relation["water"~"lake|reservoir|pond"]["name"]({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out geom;
"""


def fetch():
    data = urllib.parse.urlencode({"data": QUERY}).encode()
    req = urllib.request.Request(OVERPASS, data=data, headers={"User-Agent": "LakeWatch-Bengaluru-pipeline/1.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                return json.load(r)["elements"]
        except Exception as e:  # Overpass is busy sometimes; wait and retry
            wait = 10 * (attempt + 1)
            print(f"  Overpass error ({e}); retrying in {wait}s")
            time.sleep(wait)
    return None


def stitch(ways):
    """Joins way segments (lists of [lng, lat]) into closed rings."""
    segs = [list(w) for w in ways if len(w) >= 2]
    rings = []
    while segs:
        ring = segs.pop(0)
        changed = True
        while ring[0] != ring[-1] and changed:
            changed = False
            for i, s in enumerate(segs):
                if s[0] == ring[-1]:
                    ring += s[1:]
                elif s[-1] == ring[-1]:
                    ring += s[::-1][1:]
                elif s[-1] == ring[0]:
                    ring = s[:-1] + ring
                elif s[0] == ring[0]:
                    ring = s[::-1][:-1] + ring
                else:
                    continue
                segs.pop(i)
                changed = True
                break
        if len(ring) >= 4 and ring[0] == ring[-1]:
            rings.append(ring)
    return rings


def ring_area_m2(ring):
    """Approximate area of a lng/lat ring in square metres (fine at city scale)."""
    lat0 = sum(p[1] for p in ring) / len(ring)
    kx = 111_320 * math.cos(math.radians(lat0))
    ky = 110_540
    a = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        a += (x1 * kx) * (y2 * ky) - (x2 * kx) * (y1 * ky)
    return abs(a) / 2


def to_multipolygon(el):
    """Returns (MultiPolygon coordinates, area in ha) for an OSM way or relation."""
    if el["type"] == "way":
        ring = [[p["lon"], p["lat"]] for p in el.get("geometry", [])]
        if len(ring) < 4 or ring[0] != ring[-1]:
            return None, 0
        return [[ring]], ring_area_m2(ring) / 10_000
    outers, inners = [], []
    for m in el.get("members", []):
        if m.get("type") != "way" or "geometry" not in m:
            continue
        line = [[p["lon"], p["lat"]] for p in m["geometry"]]
        (inners if m.get("role") == "inner" else outers).append(line)
    outer_rings = stitch(outers)
    inner_rings = stitch(inners)
    if not outer_rings:
        return None, 0
    # Islands (inner rings) are simply attached to the largest outer ring.
    outer_rings.sort(key=ring_area_m2, reverse=True)
    polys = [[r] for r in outer_rings]
    polys[0] += inner_rings
    area = sum(ring_area_m2(r) for r in outer_rings) - sum(ring_area_m2(r) for r in inner_rings)
    return polys, area / 10_000


def centroid(polys):
    ring = max((p[0] for p in polys), key=ring_area_m2)
    return [sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1)]


def distance_km(a, b):
    dx = (a[0] - b[0]) * 111.32 * math.cos(math.radians(a[1]))
    dy = (a[1] - b[1]) * 110.54
    return math.hypot(dx, dy)


def main():
    print("Downloading Bengaluru water bodies from OpenStreetMap…")
    elements = fetch()
    if elements is None:
        if (OUT / "lake_outlines.geojson").exists():
            print("  OpenStreetMap server is busy; keeping the outlines downloaded last time.")
            return
        raise SystemExit("Could not reach the Overpass API and no saved outlines exist. Try again later.")
    print(f"  {len(elements)} named water features found")

    candidates = []
    for el in elements:
        polys, area = to_multipolygon(el)
        if polys and area > 0.5:
            candidates.append({"el": el, "polys": polys, "area": area, "c": centroid(polys)})

    features, missing = [], []
    for lake in LAKES:
        best = None
        for c in candidates:
            name = (c["el"]["tags"].get("name", "") + " " + c["el"]["tags"].get("name:en", "")).lower()
            if not any(n in name for n in lake["names"]):
                continue
            d = distance_km(c["c"], lake["centre"])
            if d > 4:
                continue
            score = c["area"] / (1 + d)  # big and close wins
            if best is None or score > best[0]:
                best = (score, c, d)
        if not best:
            missing.append(lake["name"])
            continue
        _, c, d = best
        osm_id = f'{c["el"]["type"]}/{c["el"]["id"]}'
        features.append(
            {
                "type": "Feature",
                "id": lake["id"],
                "properties": {
                    "id": lake["id"],
                    "name": lake["name"],
                    "osm_id": osm_id,
                    "osm_name": c["el"]["tags"].get("name"),
                    "area_ha_osm": round(c["area"], 2),
                    "centroid": [round(c["c"][0], 6), round(c["c"][1], 6)],
                },
                "geometry": {"type": "MultiPolygon", "coordinates": c["polys"]},
            }
        )
        print(f"  ✓ {lake['name']:<22} {osm_id:<20} {c['area']:8.1f} ha  ({d:.1f} km from the guess)")

    OUT.mkdir(exist_ok=True)
    fc = {"type": "FeatureCollection", "features": features}
    (OUT / "lake_outlines.geojson").write_text(json.dumps(fc))
    # A rounded copy for the app (keeps the file small).
    for f in fc["features"]:
        f["geometry"]["coordinates"] = [[[[round(x, 5), round(y, 5)] for x, y in ring] for ring in poly] for poly in f["geometry"]["coordinates"]]
    APP_DATA.write_text(json.dumps(fc, separators=(",", ":")))
    print(f"\nSaved {len(features)} outlines to {OUT / 'lake_outlines.geojson'} and {APP_DATA}")
    if missing:
        print("Not found in OpenStreetMap (they keep their circle for now):", ", ".join(missing))


if __name__ == "__main__":
    main()
