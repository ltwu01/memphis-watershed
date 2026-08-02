"""
Stage 3 of ETL pipeline

clean_data.py outputs one row per (station, parameter, timestamp),
long format. Measurements table is one row per
(station, timestamp) with a column per parameter, wide format.
This step makes that conversion.

USGS reports all parameters for a site on the same interval (typically
every 15 min), so readings for the same station/timestamp get merged into
a single row. If a station is missing a parameter, that column is
left as None/NULL in PostgreSQL.
"""

import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config.stations import PARAMETERS

PROCESSED_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "processed"

FIELD_NAMES = list(PARAMETERS.values())


def load_cleaned() -> list[dict]:
    path = PROCESSED_DATA_DIR / "cleaned_readings.json"
    if not path.exists():
        raise FileNotFoundError(f"{path} not found. Run clean_data.py first.")
    return json.loads(path.read_text())


def pivot_to_rows(readings: list[dict]) -> list[dict]:
    grouped = {}  # (station_id, timestamp) -> row dict

    for r in readings:
        key = (r["station_id"], r["timestamp"])
        if key not in grouped:
            row = {"station_id": r["station_id"], "timestamp": r["timestamp"]}
            row.update({field: None for field in FIELD_NAMES})
            grouped[key] = row
        grouped[key][r["field_name"]] = r["value"]

    rows = list(grouped.values())
    rows.sort(key=lambda row: (row["station_id"], row["timestamp"]))
    return rows


def main():
    readings = load_cleaned()
    rows = pivot_to_rows(readings)
    print(f"Transformed into {len(rows)} station/timestamp rows.")

    out_path = PROCESSED_DATA_DIR / "transformed_rows.json"
    out_path.write_text(json.dumps(rows, indent=2))
    print(f"Saved transformed rows to {out_path}")
    return rows


if __name__ == "__main__":
    main()
