"""Shared helpers: settings from pipeline/.env and the condition rule."""
import os
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
OUT = ROOT / "out"
PUBLIC = ROOT.parent / "public"


def load_env():
    """Reads KEY=value lines from pipeline/.env into os.environ (without overwriting)."""
    env_file = ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def need(key, hint):
    value = os.environ.get(key)
    if not value:
        raise SystemExit(f"Missing {key}. {hint}")
    return value


# ---------------------------------------------------------------------------
# CONDITION RULE (same as src/lib/condition.ts and the /docs page)
#   Water area since 2019 : growing or steady = 0, shrinking 0-3% = 1, more than 3% = 2
#   Algae level           : Low = 0, Moderate = 1, High = 2
#   Turbidity             : Clear = 0, Moderate = 1, Murky = 2
#   0-1 points = Good,  2-3 = Fair,  4+ = Poor
# ---------------------------------------------------------------------------
def rate_condition(first_area, latest_area, algae, turbidity):
    trend = (latest_area - first_area) / first_area * 100 if first_area else 0
    points = (0 if trend >= 0 else 1 if trend >= -3 else 2)
    points += {"Low": 0, "Moderate": 1, "High": 2}[algae]
    points += {"Clear": 0, "Moderate": 1, "Murky": 2}[turbidity]
    return "Good" if points <= 1 else "Fair" if points <= 3 else "Poor"
