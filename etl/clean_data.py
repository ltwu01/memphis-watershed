"""
Stage 2 of ETL pipeline

Parses USGS IV service's nested JSON into a flat list
of readings, and drops values that should not be trusted.

USGS shape, roughly:
  value.timeSeries[i].sourceInfo.siteCode[0].value  -> station id
  value.timeSeries[i].variable.variableCode[0].value -> parameter code (e.g. '00010')
  value.timeSeries[i].values[0].value                -> list of {value, dateTime, qualifiers}

USGS uses qualifier codes to flag data it does not fully trust, e.g.:
  'P'   provisional (not yet reviewed; normal for real-time data, we keep these)
  'Eqp' equipment malfunction (drop)
  'Ice' ice-affected reading (drop; unreliable during freezes)
  'Fld' flood-affected (drop)
Missing values come through as the sentinel -999999.
"""

import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config.stations import PARAMETERS

RAW_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"
PROCESSED_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "processed"

MISSING_SENTINEL = -999999
BAD_QUALIFIERS = {"Eqp", "Ice", "Fld", "Bkw"}


def load_raw() -> dict:
    latest_path = RAW_DATA_DIR / "latest.json"
    if not latest_path.exists():
        raise FileNotFoundError(
            f"{latest_path} not found. Run fetch_data.py first."
        )
    return json.loads(latest_path.read_text())


def is_usable(value_str: str, qualifiers: list) -> bool:
    try:
        value = float(value_str)
    except (TypeError, ValueError):
        return False

    if value == MISSING_SENTINEL:
        return False

    qualifier_codes = {q.get("qualifierCode", q) if isinstance(q, dict) else q for q in qualifiers}
    if qualifier_codes & BAD_QUALIFIERS:
        return False

    return True


def parse_readings(raw: dict) -> list[dict]:
    """
    Returns a flat list, for example:
      {"station_id": "07032000", "parameter_code": "00010",
       "field_name": "water_temp_c", "value": 18.4, "timestamp": "2026-08-01T05:00:00.000-05:00"}
    """
    readings = []
    time_series = raw.get("value", {}).get("timeSeries", [])

    for series in time_series:
        try:
            station_id = series["sourceInfo"]["siteCode"][0]["value"]
            parameter_code = series["variable"]["variableCode"][0]["value"]
        except (KeyError, IndexError):
            continue  # malformed entry -- skip rather than crash the whole run

        field_name = PARAMETERS.get(parameter_code)
        if field_name is None:
            continue  # a parameter we don't track, ignore

        value_blocks = series.get("values", [])
        if not value_blocks:
            continue

        for point in value_blocks[0].get("value", []):
            raw_value = point.get("value")
            qualifiers = point.get("qualifiers", [])
            if not is_usable(raw_value, qualifiers):
                continue

            readings.append({
                "station_id": station_id,
                "parameter_code": parameter_code,
                "field_name": field_name,
                "value": float(raw_value),
                "timestamp": point.get("dateTime"),
            })

    return readings


def main():
    raw = load_raw()
    readings = parse_readings(raw)
    print(f"Parsed {len(readings)} usable readings (bad/missing values dropped).")

    PROCESSED_DATA_DIR.mkdir(parents=True, exist_ok=True)
    out_path = PROCESSED_DATA_DIR / "cleaned_readings.json"
    out_path.write_text(json.dumps(readings, indent=2))
    print(f"Saved cleaned readings to {out_path}")
    return readings


if __name__ == "__main__":
    main()
