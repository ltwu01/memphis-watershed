import { useEffect, useState } from "react";
import { fetchDashboard } from "../api";

function scoreColor(score) {
  if (score === null) return "var(--sand-dim)";
  if (score >= 90) return "var(--moss)";
  if (score >= 70) return "var(--silt)";
  return "var(--rust)";
}

function formatRange(min, max, unit = "") {
  if (min === null || max === null) return "—";
  if (min === max) return `${min}${unit}`;
  return `${min.toLocaleString()}–${max.toLocaleString()}${unit}`;
}

export default function DashboardCards() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboard()
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return <p className="dashboard__error">Couldn't load dashboard stats: {error}</p>;
  }

  // Lead with parameters these gauges actually report (discharge, precipitation).
  // Chemistry cards (pH/DO) only appear once a station with those sensors
  // is actually reporting (avoid showing a permanently-blank card).
  const cards = [
    { label: "Stations monitored", value: stats ? stats.stations_monitored : "…" },
    {
      label: "Discharge range (24h)",
      value: stats
        ? formatRange(stats.discharge_cfs.min, stats.discharge_cfs.max, " cfs")
        : "…",
    },
    {
      label: "Precipitation (24h)",
      value:
        stats && stats.precipitation_in.total !== null
          ? `${stats.precipitation_in.total}"`
          : "—",
    },
    {
      label: "Alerts today",
      value: stats ? stats.alerts_today : "…",
      accent: stats && stats.alerts_today > 0 ? "var(--rust)" : undefined,
    },
  ];

  if (stats && stats.chem_sensors_reporting) {
    cards.push({
      label: "River quality score",
      value: stats.river_quality_score !== null ? `${stats.river_quality_score}%` : "—",
      accent: scoreColor(stats.river_quality_score),
    });
  }

  return (
    <>
      <div className="dashboard">
        {cards.map((c) => (
          <div className="dashboard__card" key={c.label}>
            <span className="dashboard__value" style={c.accent ? { color: c.accent } : undefined}>
              {c.value}
            </span>
            <span className="dashboard__label">{c.label}</span>
          </div>
        ))}
      </div>

      {stats && !stats.chem_sensors_reporting && (
        <p className="dashboard__note">
          None of the current stations report pH, dissolved oxygen, or turbidity —
          water-quality alerts will appear here once a station with those sensors is added.
        </p>
      )}

      {stats && stats.worst_station && (
        <div className="worst-station">
          <span className="worst-station__badge">⚠ Needs attention</span>
          <span>
            <strong>{stats.worst_station.name}</strong> ({stats.worst_station.river}) had{" "}
            {stats.worst_station.out_of_range_readings} out-of-range reading
            {stats.worst_station.out_of_range_readings === 1 ? "" : "s"} in the last 24 hours
            — the most of any station.
          </span>
        </div>
      )}
    </>
  );
}
