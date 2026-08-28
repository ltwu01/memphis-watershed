# Memphis Watershed Health Monitor

<img width="1108" height="599" alt="Memphis Watershed Example" src="https://github.com/user-attachments/assets/29aaa6a6-0b4c-4f25-81de-e68913f31abe" />

Real-time watershed health monitoring for Memphis, TN using live data from USGS (U.S. Geological Survey).
Live map with charts, and
an OpenAI-backed layer that generates grounded summaries and answers questions.

## Features

**Data pipeline** - Nightly runnable Python ETL that pulls from 5 USGS
gauges and handles data (drops sensor error codes,
missing-value sentinels, and out-of-service readings).

**REST API** - Express endpoints for station data, historical
measurements, and aggregate dashboard stats, plus two AI-backed endpoints.

**Interactive map & charts** - React + Leaflet map with custom station
markers, per-station time-series charts (Recharts). Whichever parameter actually has data for that station is auto-selected.

**Dashboard** - Live aggregate stats, built around stations' reported parameters(discharge, precipitation).

**AI summaries & Q&A** - Provides natural language summaries and answers free-input
questions using pre-computed statistics.

## Stations

USGS doesn't have a gauge on every named creek, so this starts with 5
real, active gauges around the Memphis watershed (see
`config/stations.py`):

| station_id | name                                      | river              |
|------------|-------------------------------------------|--------------------|
| 07032000   | Mississippi River at Memphis, TN           | Mississippi        |
| 07031820   | Wolf River at Mississippi River, Memphis    | Wolf River         |
| 07031740   | Wolf River at Hollywood St, Memphis          | Wolf River         |
| 07032200   | Nonconnah Creek near Germantown               | Nonconnah Creek    |
| 07031692   | Fletcher Creek at Sycamore View Rd              | Wolf River (trib)  |

**Not every gauge reports every parameter.** These are streamflow-focused
gauges, not full water-chemistry stations; none of the 5 currently report
usable pH, dissolved oxygen, or turbidity. One station (07032000) has a
turbidity sensor channel defined in USGS's system, but every recent
reading comes back as USGS's own "Dry" qualifier (sensor not in
contact with water/offline) rather than a real value. The pipeline
filters these out as unusable rather than treating them as real zeros.

## Data source: USGS Instantaneous Values (IV) service

No API key needed. Docs: https://waterservices.usgs.gov/rest/IV-Service.html

Example request:
```
https://waterservices.usgs.gov/nwis/iv/?format=json&sites=07032000,07031820&parameterCd=00010,00300,00400,63680,00060&period=P1D
```

Parameter codes used:

| code  | meaning                      |
|-------|-------------------------------|
| 00010 | Water temperature (°C)        |
| 00095 | Specific conductance (µS/cm)  |
| 00300 | Dissolved oxygen (mg/L)       |
| 00400 | pH                            |
| 63680 | Turbidity (FNU)                |
| 00060 | Discharge (cubic ft/s)        |
| 00045 | Precipitation (in)            |
| 00020 | Air temperature (°C)          |

## Design decisions

**The dashboard was reworked after checking real data.** It originally
reported blended average across all stations and was changed to report to an explicit min/max range (could hide a potentially unhealthy/outlier river by averaging it with four healthy ones).

**Missing data is 'null', never fabricated.** A station without a pH
sensor shows 'null'/'—' in the API and UI, since a '0' could be silently misread as "healthy," while 'null' forces an "no data" state everywhere downstream.

## Pipeline

```
fetch_data.py      -> hits USGS IV API, saves raw JSON to data/raw/
clean_data.py        -> drops bad/missing/out-of-service values, handles missing parameters
transform_data.py     -> reshapes into flat rows matching the DB schema
load_database.py       -> upserts stations, inserts measurements into PostgreSQL
run_pipeline.py          -> runs the above in order
```

Each stage reads/writes plain JSON files in 'data/', so any stage can be
run and inspected independently.

## API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/stations` | All monitoring stations |
| GET | `/api/stations/:id/history?days=N` | A station's measurement history |
| GET | `/api/dashboard` | Aggregate stats across all stations |
| POST | `/api/analyze` | AI-generated summary of one station's trends |
| POST | `/api/ask` | Free-text Q&A grounded in station data |

## Setup

**Database + ETL pipeline:**
```bash
cd memphis-watershed
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # edit with your local PostgreSQL creds

createdb watershed
psql watershed -f db/schema.sql
python etl/run_pipeline.py
```

**API:**
```bash
cd api
npm install
cp .env.example .env             # add your PostgreSQL creds + OPENAI_API_KEY
npm start                         # runs at http://localhost:3000
```

**Frontend:**
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                       # runs at http://localhost:5173
```

## Known limitations / what's next

- No station currently reports usable pH/DO/turbidity. The alert and
  "worst station" logic that depend on those thresholds are built and
  tested, but unused until a station with working chemistry
  sensors is added (none are found operating near Memphis at the time
  of writing).
- ETL pipeline is run manually; nightly automation (cron job/scheduled
  container) is a planned next step, not yet implemented.
- No authentication yet; all endpoints are currently public/read-only.
