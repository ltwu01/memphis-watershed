const express = require("express");
const router = express.Router();
const pool = require("../db");
const { computeTrends, trendsToText } = require("../services/trends");
const { answerQuestion } = require("../services/openai");

/**
 * POST /api/ask
 * body: { question: string }
 *
 * Grounding strategy:
 * 1. Check whether the question mentions a known station or river by name.
 * 2. If so, pull that station's trend data as context. Otherwise, fall back to system-wide dashboard stats.
 * 
 */
router.post("/", async (req, res) => {
  const { question } = req.body || {};

  if (!question || typeof question !== "string" || question.trim().length < 3) {
    return res.status(400).json({ error: "question is required (min 3 characters)" });
  }
  if (question.length > 500) {
    return res.status(400).json({ error: "question is too long (max 500 characters)" });
  }

  try {
    const stationsResult = await pool.query("SELECT station_id, name, river FROM stations");
    const stations = stationsResult.rows;

    const lowerQuestion = question.toLowerCase();
    const matchedStation = stations.find(
      (s) =>
        lowerQuestion.includes(s.river.toLowerCase()) ||
        lowerQuestion.includes(s.name.toLowerCase())
    );

    let contextText;
    let matchedStationInfo = null;

    if (matchedStation) {
      const measurementsResult = await pool.query(
        `SELECT timestamp, water_temp_c, ph, dissolved_oxygen_mg_l, turbidity_fnu, discharge_cfs
         FROM measurements
         WHERE station_id = $1
           AND timestamp >= now() - interval '30 days'
         ORDER BY timestamp ASC`,
        [matchedStation.station_id]
      );
      const trends = computeTrends(measurementsResult.rows);
      contextText = trendsToText(matchedStation.name, trends);
      matchedStationInfo = matchedStation;
    } else {
      // No specific station recognized: fall back to a system-wide snapshot
      // so the model still has something to work with.
      // Leads with discharge/precipitation since that's what these specific stations actually report.
      // pH/DO are included only if a station happens to have them, so this doesn't go stale the
      // moment a chemistry-sensor station is added later either.
      const summaryResult = await pool.query(
        `SELECT
           ROUND(AVG(discharge_cfs)::numeric, 0) AS avg_discharge,
           ROUND(SUM(precipitation_in)::numeric, 2) AS total_precip,
           ROUND(AVG(ph)::numeric, 2) AS avg_ph,
           ROUND(AVG(dissolved_oxygen_mg_l)::numeric, 2) AS avg_oxygen,
           COUNT(*) FILTER (WHERE ph IS NOT NULL OR dissolved_oxygen_mg_l IS NOT NULL
                              OR turbidity_fnu IS NOT NULL) AS chem_readings,
           COUNT(*) AS reading_count
         FROM measurements
         WHERE timestamp >= now() - interval '24 hours'`
      );
      const row = summaryResult.rows[0];
      const chemSensorsReporting = parseInt(row.chem_readings, 10) > 0;

      contextText =
        `System-wide snapshot across ${stations.length} stations (last 24h): ` +
        `average discharge ${row.avg_discharge ?? "no data"} cfs, ` +
        `total precipitation ${row.total_precip ?? "no data"} inches, ` +
        (chemSensorsReporting
          ? `average pH ${row.avg_ph}, average dissolved oxygen ${row.avg_oxygen} mg/L, `
          : `no pH/dissolved-oxygen/turbidity sensors are currently reporting on any station, `) +
        `${row.reading_count} total readings. Known stations: ` +
        stations.map((s) => `${s.name} (${s.river})`).join("; ") +
        ". No specific station was recognized in the question, so only this general data is available.";
    }

    let answer;
    try {
      answer = await answerQuestion(question, contextText);
    } catch (aiErr) {
      console.error("OpenAI Q&A failed:", aiErr.message);
      return res.status(502).json({
        error: "AI answer unavailable right now",
        detail: aiErr.message,
        matched_station: matchedStationInfo,
      });
    }

    res.json({ question, matched_station: matchedStationInfo, answer });
  } catch (err) {
    console.error("Error in /api/ask:", err);
    res.status(500).json({ error: "Failed to answer question" });
  }
});

module.exports = router;
