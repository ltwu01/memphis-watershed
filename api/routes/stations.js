/**
 * Station API route handlers.
 * Uses the shared PostgreSQL pool to retrieve station data and measurement history.
 */

const express = require("express");
const router = express.Router();
const pool = require("../db");

/**
 * GET /api/stations
 * Returns every monitoring station (for map markers).
 */
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT station_id, name, river, latitude, longitude FROM stations ORDER BY name"
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching stations:", err);
    res.status(500).json({ error: "Failed to fetch stations" });
  }
});

/**
 * GET /api/stations/:id/history
 * Returns measurements for one station, most recent first.
 * Optional ?days=N query param controls how far back to look (default 365).
 */
router.get("/:id/history", async (req, res) => {
  const { id } = req.params;
  const days = parseInt(req.query.days, 10) || 365;

  if (days <= 0 || days > 3650) {
    // Prevents any accidental request such as ?days=99999999 scanning
    // the whole table.
    return res.status(400).json({ error: "days must be between 1 and 3650" });
  }

  try {
    // First confirm the station actually exists, so a bad ID returns a
    // clear 404 instead of an empty array.
    const stationCheck = await pool.query(
      "SELECT station_id, name, river FROM stations WHERE station_id = $1",
      [id]
    );
    if (stationCheck.rows.length === 0) {
      return res.status(404).json({ error: `Station ${id} not found` });
    }

    const result = await pool.query(
      `SELECT timestamp, water_temp_c, conductivity_us_cm, dissolved_oxygen_mg_l,
              ph, turbidity_fnu, discharge_cfs, precipitation_in, air_temp_c
       FROM measurements
       WHERE station_id = $1
         AND timestamp >= now() - ($2::text || ' days')::interval
       ORDER BY timestamp DESC`,
      [id, days]
    );

    res.json({
      station: stationCheck.rows[0],
      count: result.rows.length,
      measurements: result.rows,
    });
  } catch (err) {
    console.error(`Error fetching history for station ${id}:`, err);
    res.status(500).json({ error: "Failed to fetch station history" });
  }
});

module.exports = router;
