"""
Stage 4 of ETL pipeline

Loads stations (from config) and measurements (from transform_data.py's
output) into PostgreSQL.

Uses ON CONFLICT ... DO UPDATE (upsert) rather than plain INSERT, so
re-running the pipeline for an already-loaded night does not create
duplicate rows or crash on a unique constraint; it just overwrites with
the latest values.
"""

import json
import os
import sys
from pathlib import Path

import psycopg2
from dotenv import load_dotenv

sys.path.append(str(Path(__file__).resolve().parent.parent))
from config.stations import STATIONS

PROCESSED_DATA_DIR = Path(__file__).resolve().parent.parent / "data" / "processed"

load_dotenv()


def get_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "watershed"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD", ""),
    )


def load_stations(conn):
    """Make sure every configured station exists in the DB. Safe to re-run."""
    with conn.cursor() as cur:
        for s in STATIONS:
            cur.execute(
                """
                INSERT INTO stations (station_id, name, river, latitude, longitude)
                VALUES (%(station_id)s, %(name)s, %(river)s, %(latitude)s, %(longitude)s)
                ON CONFLICT (station_id) DO UPDATE SET
                    name = EXCLUDED.name,
                    river = EXCLUDED.river,
                    latitude = EXCLUDED.latitude,
                    longitude = EXCLUDED.longitude
                """,
                s,
            )
    conn.commit()
    print(f"Upserted {len(STATIONS)} stations.")


def load_measurements(conn, rows: list[dict]):
    with conn.cursor() as cur:
        for row in rows:
            cur.execute(
                """
                INSERT INTO measurements (
                    station_id, timestamp, water_temp_c, conductivity_us_cm,
                    dissolved_oxygen_mg_l, ph, turbidity_fnu, discharge_cfs,
                    precipitation_in, air_temp_c
                ) VALUES (
                    %(station_id)s, %(timestamp)s, %(water_temp_c)s, %(conductivity_us_cm)s,
                    %(dissolved_oxygen_mg_l)s, %(ph)s, %(turbidity_fnu)s, %(discharge_cfs)s,
                    %(precipitation_in)s, %(air_temp_c)s
                )
                ON CONFLICT (station_id, timestamp) DO UPDATE SET
                    water_temp_c = EXCLUDED.water_temp_c,
                    conductivity_us_cm = EXCLUDED.conductivity_us_cm,
                    dissolved_oxygen_mg_l = EXCLUDED.dissolved_oxygen_mg_l,
                    ph = EXCLUDED.ph,
                    turbidity_fnu = EXCLUDED.turbidity_fnu,
                    discharge_cfs = EXCLUDED.discharge_cfs,
                    precipitation_in = EXCLUDED.precipitation_in,
                    air_temp_c = EXCLUDED.air_temp_c
                """,
                row,
            )
    conn.commit()
    print(f"Upserted {len(rows)} measurement rows.")


def main():
    rows_path = PROCESSED_DATA_DIR / "transformed_rows.json"
    if not rows_path.exists():
        raise FileNotFoundError(f"{rows_path} not found. Run transform_data.py first.")
    rows = json.loads(rows_path.read_text())

    conn = get_connection()
    try:
        load_stations(conn)
        load_measurements(conn, rows)
    finally:
        conn.close()


if __name__ == "__main__":
    main()
