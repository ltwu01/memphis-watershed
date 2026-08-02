"""
Runs ETL pipeline in order: fetch -> clean -> transform -> load.

For cron job to call once a night.
"""

import sys
import time
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from etl import fetch_data, clean_data, transform_data, load_database


def main():
    start = time.time()
    print("=== Memphis Watershed ETL pipeline starting ===")

    print("\n[1/4] fetch_data")
    fetch_data.main()

    print("\n[2/4] clean_data")
    clean_data.main()

    print("\n[3/4] transform_data")
    transform_data.main()

    print("\n[4/4] load_database")
    load_database.main()

    elapsed = time.time() - start
    print(f"\n=== Pipeline finished in {elapsed:.1f}s ===")


if __name__ == "__main__":
    main()
