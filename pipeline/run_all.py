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

# Email people whose lake got worse (only when email settings are in pipeline/.env).
import os
import subprocess
import sys

sys.path.insert(0, str(HERE))
from common import load_env  # noqa: E402

load_env()
print("\n===== send_alerts.py =====")
if os.environ.get("SMTP_USER") and os.environ.get("SMTP_PASSWORD"):
    subprocess.run([sys.executable, str(HERE / "send_alerts.py")], check=False)
else:
    print("Skipped: add SMTP_USER and SMTP_PASSWORD to pipeline/.env to send alert emails.")

print("\nAll done. Refresh the app to see the new numbers.")
