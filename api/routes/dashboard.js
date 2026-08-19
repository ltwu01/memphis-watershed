const express = require("express");
const router = express.Router();
const pool = require("../db");

/**
 * Water-quality thresholds used to flag a reading as "outside safe range."
 * General freshwater aquatic-life guidelines, not site-specific regulatory
 * limits; used for general alert signal
 */
const THRESHOLDS = {
  ph: { min: 6.5, max: 9.0 },
  dissolved_oxygen_mg_l: { min: 4.0, max: null },
  turbidity_fnu: { min: null, max: 50 },
};

function outOfRangeClause(column) {
  const { min, max } = THRESHOLDS[column];
  const conditions = [];
  if (min !== null) conditions.push(`${column} < ${min}`);
  if (max !== null) conditions.push(`${column} > ${max}`);
  return `(${column} IS NOT NULL AND (${conditions.join(" OR ")}))`;
}

/**
 * GET /api/dashboard
 *
 * Design note: None of the 5 configured USGS gauges report
 * pH, dissolved oxygen, or turbidity, since they are streamflow-focused
 * stations, not full water-chemistry stations. These cards lead with what these
 * specific stations actually report (discharge, precipitation) and keeps
 * the chemistry-based alert/quality-score fields for when/if a station
 * with those sensors gets added later. They will correctly read "no data"
 */
router.get("/", async (req, res) => {
  try {
    const stationCountResult = await pool.query("SELECT COUNT(*) FROM stations");
    const stationsMonitored = parseInt(stationCountResult.rows[0].count, 10);

    // What these stations actually report: discharge (streamflow) and
    // precipitation.
    const flowResult = await pool.query(
      `SELECT
         ROUND(MIN(discharge_cfs)::numeric, 0) AS discharge_min,
         ROUND(MAX(discharge_cfs)::numeric, 0) AS discharge_max,
         ROUND(AVG(discharge_cfs)::numeric, 0) AS discharge_avg,
         ROUND(SUM(precipitation_in)::numeric, 2) AS precip_total,
         COUNT(*) FILTER (WHERE discharge_cfs IS NOT NULL) AS discharge_readings,
         COUNT(*) FILTER (WHERE precipitation_in IS NOT NULL) AS precip_readings
       FROM measurements
       WHERE timestamp >= now() - interval '24 hours'`
    );
    const f = flowResult.rows[0];

    // Water-chemistry fields (pH/DO/turbidity); kept for when a station
    // with those sensors exists. Currently expected to read null/0 for
    // this specific station set. This is accurate, not broken
    const rangeResult = await pool.query(
      `SELECT
         ROUND(MIN(ph)::numeric, 2) AS ph_min,
         ROUND(MAX(ph)::numeric, 2) AS ph_max,
         ROUND(MIN(dissolved_oxygen_mg_l)::numeric, 2) AS oxygen_min,
         ROUND(MAX(dissolved_oxygen_mg_l)::numeric, 2) AS oxygen_max,
         COUNT(*) FILTER (WHERE ph IS NOT NULL OR dissolved_oxygen_mg_l IS NOT NULL
                            OR turbidity_fnu IS NOT NULL) AS chem_readings
       FROM measurements
       WHERE timestamp >= now() - interval '24 hours'`
    );
    const r = rangeResult.rows[0];
    const chemSensorsReporting = parseInt(r.chem_readings, 10) > 0;

    const alertClauses = Object.keys(THRESHOLDS).map(outOfRangeClause).join(" OR ");

    const alertResult = await pool.query(
      `SELECT COUNT(*) FROM measurements
       WHERE timestamp >= now() - interval '24 hours'
         AND (${alertClauses})`
    );
    const alertsToday = parseInt(alertResult.rows[0].count, 10);
    const totalChemReadings = parseInt(r.chem_readings, 10);

    const qualityScore =
      totalChemReadings > 0
        ? Math.round(((totalChemReadings - alertsToday) / totalChemReadings) * 100)
        : null;

    let worstStation = null;
    if (chemSensorsReporting) {
      const worstStationResult = await pool.query(
        `SELECT station_id, COUNT(*) AS flag_count
         FROM measurements
         WHERE timestamp >= now() - interval '24 hours'
           AND (${alertClauses})
         GROUP BY station_id
         ORDER BY flag_count DESC
         LIMIT 1`
      );
      if (worstStationResult.rows.length > 0) {
        const { station_id, flag_count } = worstStationResult.rows[0];
        const stationInfo = await pool.query(
          "SELECT name, river FROM stations WHERE station_id = $1",
          [station_id]
        );
        worstStation = {
          station_id,
          name: stationInfo.rows[0]?.name ?? station_id,
          river: stationInfo.rows[0]?.river ?? null,
          out_of_range_readings: parseInt(flag_count, 10),
        };
      }
    }

    res.json({
      stations_monitored: stationsMonitored,
      discharge_cfs: {
        min: f.discharge_min !== null ? Number(f.discharge_min) : null,
        max: f.discharge_max !== null ? Number(f.discharge_max) : null,
        avg: f.discharge_avg !== null ? Number(f.discharge_avg) : null,
        reading_count: parseInt(f.discharge_readings, 10),
      },
      precipitation_in: {
        total: f.precip_total !== null ? Number(f.precip_total) : null,
        reading_count: parseInt(f.precip_readings, 10),
      },
      chem_sensors_reporting: chemSensorsReporting,
      ph: { min: r.ph_min !== null ? Number(r.ph_min) : null, max: r.ph_max !== null ? Number(r.ph_max) : null },
      dissolved_oxygen: {
        min: r.oxygen_min !== null ? Number(r.oxygen_min) : null,
        max: r.oxygen_max !== null ? Number(r.oxygen_max) : null,
      },
      alerts_today: alertsToday,
      river_quality_score: qualityScore,
      worst_station: worstStation,
      window: "last 24 hours",
    });
  } catch (err) {
    console.error("Error computing dashboard stats:", err);
    res.status(500).json({ error: "Failed to compute dashboard stats" });
  }
});

module.exports = router;
