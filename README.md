# Memphis Watershed Health Monitor

<img width="1108" height="599" alt="Memphis Watershed Example" src="https://github.com/user-attachments/assets/29aaa6a6-0b4c-4f25-81de-e68913f31abe" />

Python ETL pipeline pulls real-time water data from
USGS gauges around Memphis, cleans/normalizes it, and loads it into
PostgreSQL. 

## Why these stations

USGS does not have a gauge on every named creek, so ETL starts with 5
real, active-ish gauges around the Memphis watershed (see
`config/stations.py`):

| station_id | name                                   | river           |
|------------|----------------------------------------|-----------------|
| 07032000   | Mississippi River at Memphis, TN       | Mississippi     |
| 07031820   | Wolf River at Mississippi River, Memphis| Wolf River     |
| 07031740   | Wolf River at Hollywood St, Memphis    | Wolf River      |
| 07032200   | Nonconnah Creek near Germantown        | Nonconnah Creek |
| 07031692   | Fletcher Creek at Sycamore View Rd     | Wolf River (trib)|

Not every gauge reports every parameter (e.g. pH and D.O. sensors
are less common than stage/discharge). The pipeline is written to handle
missing parameters rather than assuming all 7 are always present

## Data source: USGS Instantaneous Values (IV) service

Docs: https://waterservices.usgs.gov/rest/IV-Service.html (no API key needed)

Example request (last 1 day, water temp + DO + pH + turbidity + discharge):
```
https://waterservices.usgs.gov/nwis/iv/?format=json&sites=07032000,07031820&parameterCd=00010,00300,00400,63680,00060&period=P1D
```

Parameter codes used:
| code  | meaning                    |
|-------|-----------------------------|
| 00010 | Water temperature (°C)      |
| 00095 | Specific conductance (µS/cm)|
| 00300 | Dissolved oxygen (mg/L)     |
| 00400 | pH                          |
| 63680 | Turbidity (FNU)             |
| 00060 | Discharge (cubic ft/s)      |
| 00045 | Precipitation (in)          |
| 00020 | Air temperature (°C)        |

## Pipeline

```
fetch_data.py      -> hits USGS IV API, saves raw JSON to data/raw/
clean_data.py       -> drops bad/estimated values, handles missing params
transform_data.py   -> reshapes into flat rows matching the DB schema
load_database.py    -> upserts stations, inserts measurements into Postgres
run_pipeline.py      -> runs above files in order
```

Each stage reads/writes plain JSON files in `data/`, so each stage can be ran
independently.

## Setup

```bash
cd memphis-watershed
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env             # then edit .env with your local Postgres creds

# create database once:
createdb watershed
psql watershed -f db/schema.sql

# run pipeline:
python etl/run_pipeline.py
```
