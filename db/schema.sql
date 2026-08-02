-- Memphis Watershed Health Monitor --
-- Run with: psql watershed -f db/schema.sql --

CREATE TABLE IF NOT EXISTS stations (
    station_id   TEXT PRIMARY KEY,        -- USGS site number, e.g. '07032000'
    name         TEXT NOT NULL,
    river        TEXT NOT NULL,
    latitude     DOUBLE PRECISION NOT NULL,
    longitude    DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS measurements (
    measurement_id         BIGSERIAL PRIMARY KEY,
    station_id             TEXT NOT NULL REFERENCES stations(station_id),
    timestamp               TIMESTAMPTZ NOT NULL,
    water_temp_c            DOUBLE PRECISION,
    conductivity_us_cm      DOUBLE PRECISION,
    dissolved_oxygen_mg_l   DOUBLE PRECISION,
    ph                      DOUBLE PRECISION,
    turbidity_fnu            DOUBLE PRECISION,
    discharge_cfs            DOUBLE PRECISION,
    precipitation_in         DOUBLE PRECISION,
    air_temp_c               DOUBLE PRECISION,
    -- one reading per station per timestamp; re-running the pipeline
    -- for the same night is safe (upsert, not duplicate rows)
    UNIQUE (station_id, timestamp)
);

CREATE INDEX IF NOT EXISTS idx_measurements_station_time
    ON measurements (station_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS alerts (
    alert_id     BIGSERIAL PRIMARY KEY,
    station_id   TEXT NOT NULL REFERENCES stations(station_id),
    reason       TEXT NOT NULL,           -- e.g. 'pH out of range', 'turbidity spike'
    severity     TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Placeholder for later ML predictions -- table exists now so the
-- schema does not need a breaking migration later, but nothing writes to
-- it yet.
CREATE TABLE IF NOT EXISTS predictions (
    prediction_id     BIGSERIAL PRIMARY KEY,
    station_id         TEXT NOT NULL REFERENCES stations(station_id),
    future_date         DATE NOT NULL,
    predicted_quality   TEXT,
    confidence           DOUBLE PRECISION,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
