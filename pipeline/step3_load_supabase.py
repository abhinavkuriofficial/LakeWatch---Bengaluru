"""STEP 3: load the measurements from step 2 into Supabase.

Updates lakes (outline, centre, area, quality, condition; is_sample = false),
lake_area_history, the before/after crops in lake_images, and marks any queued
"Refresh satellite data" requests as done.

Run:  python pipeline/step3_load_supabase.py
Needs in pipeline/.env:  SUPABASE_URL=...  and  SUPABASE_SERVICE_ROLE_KEY=...
(the service_role key stays on your computer; never put it in the app or on GitHub)
"""
import json
import urllib.error
import urllib.request

from common import OUT, load_env, need

load_env()
URL = need("SUPABASE_URL", "Add SUPABASE_URL=https://<project>.supabase.co to pipeline/.env").rstrip("/")
KEY = need("SUPABASE_SERVICE_ROLE_KEY", "Add SUPABASE_SERVICE_ROLE_KEY=... (Supabase > Project Settings > API Keys > secret) to pipeline/.env")


def rest(method, path, body=None, prefer=None):
    headers = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}
    if prefer:
        headers["Prefer"] = prefer
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{URL}/rest/v1/{path}", data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            text = r.read().decode()
            return json.loads(text) if text else None
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Supabase said {e.code} for {method} {path}: {e.read().decode()}")


def wkt_multipolygon(coords):
    polys = []
    for poly in coords:
        rings = ["(" + ", ".join(f"{x} {y}" for x, y in ring) + ")" for ring in poly]
        polys.append("(" + ", ".join(rings) + ")")
    return "SRID=4326;MULTIPOLYGON(" + ", ".join(polys) + ")"


def main():
    stats = json.loads((OUT / "lake_stats.json").read_text())
    updated_at = stats["data_date"]
    for lake in stats["lakes"]:
        lng, lat = lake["centroid"]
        row = {
            "id": lake["id"],
            "name": lake["name"],
            "locality": lake["locality"],
            "polygon_id": lake["osm_id"],
            "geom": wkt_multipolygon(lake["geometry"]["coordinates"]),
            "centroid": f"SRID=4326;POINT({lng} {lat})",
            "area_ha_latest": lake["area_ha_latest"],
            "condition": lake["condition"],
            "water_colour": lake["water_colour"],
            "algae_level": lake["algae_level"],
            "turbidity": lake["turbidity"],
            "is_sample": False,
            "updated_at": updated_at,
        }
        # Keep the admin's "hidden" choice: upsert only the columns above.
        rest("POST", "lakes?on_conflict=id", [row], prefer="resolution=merge-duplicates")
        history = [{"lake_id": lake["id"], "year": int(y), "area_ha": a} for y, a in lake["area_history"].items()]
        rest("POST", "lake_area_history?on_conflict=lake_id,year", history, prefer="resolution=merge-duplicates")
        rest("DELETE", f"lake_images?lake_id=eq.{lake['id']}&source=eq.sentinel")
        crops = [
            {
                "lake_id": lake["id"],
                "source": "sentinel",
                "year": int(y),
                "url": url,
                "author": "Contains modified Copernicus Sentinel data",
                "licence": "Copernicus open data licence",
                "status": "approved",
            }
            for y, url in lake["crops"].items()
        ]
        if crops:
            rest("POST", "lake_images", crops)
        print(f"  ✓ {lake['name']}")

    done = rest("PATCH", "refresh_requests?status=in.(queued,running)", {"status": "done"}, prefer="return=representation")
    print(f"\nLoaded {len(stats['lakes'])} lakes into Supabase. Marked {len(done or [])} refresh request(s) as done.")


if __name__ == "__main__":
    main()
