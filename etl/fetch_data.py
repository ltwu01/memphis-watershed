"""
Stage 1 of ETL pipeline

Hits the USGS Instantaneous Values (IV) web service for every station in
config/stations.py and saves the raw JSON response to disk.

Saves raw JSON to prevent need to re-fetch data in case of bugs and keep record
of exact measurements sent by USGS.
"""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config.stations import STATION_IDS, PARAMETER_CODES, USGS_IV_BASE_URL

RAW_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "raw"


def fetch_latest_readings(period: str = "P1D") -> dict:
    """
    Call the USGS IV service for all configured stations/parameters.
    period='P1D' means "last 1 day" in ISO 8601 duration format.
    """
    params = {
        "format": "json",
        "sites": ",".join(STATION_IDS),
        "parameterCd": ",".join(PARAMETER_CODES),
        "period": period,
    }

    response = requests.get(USGS_IV_BASE_URL, params=params, timeout=30)
    response.raise_for_status()  # crash loudly if USGS is down/errors, don't silently continue
    return response.json()


def save_raw(data: dict) -> Path:
    RAW_DATA_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    out_path = RAW_DATA_DIR / f"usgs_raw_{timestamp}.json"
    out_path.write_text(json.dumps(data, indent=2))
    return out_path


def main():
    print(f"Fetching latest readings for {len(STATION_IDS)} stations...")
    data = fetch_latest_readings()

    time_series = data.get("value", {}).get("timeSeries", [])
    print(f"USGS returned {len(time_series)} time series.")

    out_path = save_raw(data)
    print(f"Saved raw data to {out_path}")

    """
    Create stable 'latest.json' pointer so downstream stages
    always know where to look without needing to parse filenames.
    """
    latest_path = RAW_DATA_DIR / "latest.json"
    latest_path.write_text(json.dumps(data, indent=2))

    return out_path


if __name__ == "__main__":
    main()
