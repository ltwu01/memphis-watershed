/**
 * Right-hand panel that calls fetchStationHitory() and renders line charts
 * (via Recharts) for available parameters
*/

import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import { fetchStationHistory, fetchAnalysis } from "../api";

const PARAMETERS = [
  { key: "water_temp_c", label: "Water temp", unit: "°C" },
  { key: "ph", label: "pH", unit: "" },
  { key: "dissolved_oxygen_mg_l", label: "Dissolved oxygen", unit: "mg/L" },
  { key: "turbidity_fnu", label: "Turbidity", unit: "FNU" },
  { key: "discharge_cfs", label: "Discharge", unit: "cfs" },
];

export default function StationDetail({ station }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(null);
  const [parameter, setParameter] = useState("water_temp_c");
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState(null);

  useEffect(() => {
    if (!station) return;
    setHistory(null);
    setError(null);
    setSummary(null);
    setSummaryError(null);
    fetchStationHistory(station.station_id, 30)
      .then((data) => {
        setHistory(data);
        // Auto-pick the first parameter that actually has data for this
        // station, since not every gauge reports every parameter.
        const withData = PARAMETERS.find((p) =>
          data.measurements.some((m) => m[p.key] !== null)
        );
        if (withData) setParameter(withData.key);
      })
      .catch((err) => setError(err.message));
  }, [station]);

  function handleGenerateSummary() {
    setSummaryLoading(true);
    setSummaryError(null);
    fetchAnalysis(station.station_id)
      .then((data) => setSummary(data))
      .catch((err) => setSummaryError(err.message))
      .finally(() => setSummaryLoading(false));
  }

  if (!station) {
    return (
      <div className="detail-panel detail-panel--empty">
        <p>Select a station on the map or list to see its readings.</p>
      </div>
    );
  }

  const activeParam = PARAMETERS.find((p) => p.key === parameter);
  const chartData = history
    ? history.measurements
        .filter((m) => m[parameter] !== null)
        .map((m) => ({
          time: new Date(m.timestamp).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          value: m[parameter],
        }))
        .reverse()
    : [];

  return (
    <div className="detail-panel">
      <h2>{station.name}</h2>
      <p className="detail-panel__river">{station.river}</p>

      {error && <p className="detail-panel__error">Couldn't load history: {error}</p>}
      {!error && !history && <p className="detail-panel__loading">Loading readings…</p>}

      {history && (
        <>
          <div className="param-picker">
            {PARAMETERS.map((p) => {
              const hasData = history.measurements.some((m) => m[p.key] !== null);
              return (
                <button
                  key={p.key}
                  disabled={!hasData} // Auto-disable buttons for unavailable parameters
                  className={
                    "param-picker__btn" +
                    (parameter === p.key ? " param-picker__btn--active" : "")
                  }
                  onClick={() => setParameter(p.key)}
                  title={hasData ? undefined : "No data reported for this station"}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {chartData.length === 0 ? (
            <p className="detail-panel__loading">
              This station hasn't reported {activeParam.label.toLowerCase()} in the
              last 30 days.
            </p>
          ) : (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#2a4a4f" vertical={false} />
                  <XAxis dataKey="time" stroke="#a99878" fontSize={12} />
                  <YAxis
                    stroke="#a99878"
                    fontSize={12}
                    unit={activeParam.unit ? ` ${activeParam.unit}` : ""}
                  />
                  <Tooltip
                    contentStyle={{
                      background: "#1a3339",
                      border: "1px solid #2a4a4f",
                      color: "#d9c7a0",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="#c99a52"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="ai-summary">
            <button
              className="ai-summary__btn"
              onClick={handleGenerateSummary}
              disabled={summaryLoading}
            >
              {summaryLoading ? "Generating…" : "✨ Generate AI summary"}
            </button>

            {summaryError && (
              <p className="ai-summary__error">
                {summaryError.includes("OPENAI_API_KEY")
                  ? "AI summaries need an OpenAI API key set in api/.env."
                  : `Couldn't generate summary: ${summaryError}`}
              </p>
            )}

            {summary && (
              <div className="ai-summary__result">
                <p>{summary.summary}</p>
                <span className="ai-summary__note">
                  Based on {summary.trends.length} tracked parameter(s) over the
                  last {summary.window_days} days.
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
