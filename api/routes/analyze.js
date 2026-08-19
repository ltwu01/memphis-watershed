const express = require("express");
const router = express.Router();
const pool = require("../db");
const { computeTrends, trendsToText } = require("../services/trends");
const { generateSummary } = require("../services/openai");

/**
 * POST /api/analyze
 * body: { station_id: string, days?: number }
 *
 * Pulls a station's recent measurements, computes trend stats in plain
 * JS (no AI involved in the math), and asks LLM only to describe
 * those already-computed numbers in plain language.
 */
router.post("/", async (req, res) => {
  const { station_id, days } = req.body || {};
  const windowDays = parseInt(days, 10) || 30;

  if (!station_id) {
    return res.status(400).json({ error: "station_id is required" });
  }

  try {
    const stationResult = await pool.query(
      "SELECT station_id, name, river FROM stations WHERE station_id = $1",
      [station_id]
    );
    if (stationResult.rows.length === 0) {
      return res.status(404).json({ error: `Station ${station_id} not found` });
    }
    const station = stationResult.rows[0];

    const measurementsResult = await pool.query(
      `SELECT timestamp, water_temp_c, ph, dissolved_oxygen_mg_l, turbidity_fnu, discharge_cfs
       FROM measurements
       WHERE station_id = $1
         AND timestamp >= now() - ($2::text || ' days')::interval
       ORDER BY timestamp ASC`,
      [station_id, windowDays]
    );

    const trends = computeTrends(measurementsResult.rows);
    const trendText = trendsToText(station.name, trends);

    let summary;
    try {
      summary = await generateSummary(trendText);
    } catch (aiErr) {
      // In case of missing key/rate limit/network issue
      // Distinguish "AI is unavailable" from other code errors.
      console.error("OpenAI summary generation failed:", aiErr.message);
      return res.status(502).json({
        error: "AI summary unavailable right now",
        detail: aiErr.message,
        station,
        trends,
      });
    }

    res.json({ station, window_days: windowDays, trends, summary });
  } catch (err) {
    console.error("Error in /api/analyze:", err);
    res.status(500).json({ error: "Failed to analyze station" });
  }
});

module.exports = router;
