/**
 * Turns raw measurement rows into a small set of trend stats that are
 * safe to hand to an LLM as grounding context, i.e. the LLM is only
 * ever asked to describe numbers already computed, not invent
 * its own interpretation of raw data.
 */

const TRACKED_PARAMS = [
  { key: "water_temp_c", label: "water temperature", unit: "°C" },
  { key: "ph", label: "pH", unit: "" },
  { key: "dissolved_oxygen_mg_l", label: "dissolved oxygen", unit: "mg/L" },
  { key: "turbidity_fnu", label: "turbidity", unit: "FNU" },
  { key: "discharge_cfs", label: "discharge", unit: "cfs" },
];

function average(nums) {
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/**
 * measurements: array of rows, each with a timestamp and the parameter
 * columns, ordered oldest first. Splits the window in half and compares
 * the average of the first half to the second half
 * Serves as a simple signal for whether the trend is up or down,
 * not a statistical model
 */
function computeTrends(measurements) {
  const trends = [];

  for (const param of TRACKED_PARAMS) {
    const values = measurements
      .filter((m) => m[param.key] !== null && m[param.key] !== undefined)
      .map((m) => Number(m[param.key]));

    if (values.length < 4) {
      // Not enough data to say anything meaningful about a trend;
      // being clear about this rather than making up a number.
      continue;
    }

    const midpoint = Math.floor(values.length / 2);
    const firstHalfAvg = average(values.slice(0, midpoint));
    const secondHalfAvg = average(values.slice(midpoint));
    const percentChange =
      firstHalfAvg !== 0 ? ((secondHalfAvg - firstHalfAvg) / Math.abs(firstHalfAvg)) * 100 : null;

    trends.push({
      parameter: param.label,
      unit: param.unit,
      sample_count: values.length,
      earlier_avg: Number(firstHalfAvg.toFixed(2)),
      recent_avg: Number(secondHalfAvg.toFixed(2)),
      percent_change: percentChange !== null ? Number(percentChange.toFixed(1)) : null,
      direction:
        percentChange === null
          ? "flat"
          : percentChange > 3
          ? "rising"
          : percentChange < -3
          ? "falling"
          : "flat",
    });
  }

  return trends;
}

/** Renders trend stats as plain-text bullet lines for LLM prompt. */
function trendsToText(stationName, trends) {
  if (trends.length === 0) {
    return `${stationName} does not have enough recent data to compute trends.`;
  }
  const lines = trends.map(
    (t) =>
      `- ${t.parameter}: averaged ${t.earlier_avg}${t.unit} earlier in the period, ` +
      `${t.recent_avg}${t.unit} more recently ` +
      `(${t.direction}${t.percent_change !== null ? `, ${t.percent_change > 0 ? "+" : ""}${t.percent_change}%` : ""}, ` +
      `based on ${t.sample_count} readings).`
  );
  return `${stationName} trends over the period:\n${lines.join("\n")}`;
}

module.exports = { computeTrends, trendsToText, TRACKED_PARAMS };
