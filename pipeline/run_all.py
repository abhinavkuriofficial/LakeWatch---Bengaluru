"""Runs the whole satellite pipeline: outlines -> Earth Engine -> Supabase.

Run:  python pipeline/run_all.py
Use this whenever an admin presses "Refresh satellite data" (or once a month).
"""
import runpy
import pathlib

HERE = pathlib.Path(__file__).resolve().parent

for step in ("step1_fetch_osm_lakes.py", "step2_earth_engine.py", "step3_load_supabase.py"):
    print(f"\n===== {step} =====")
    runpy.run_path(str(HERE / step), run_name="__main__")

print("\nAll done. Refresh the app to see the new numbers.")
