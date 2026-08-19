/*
 * Sends HTTP requests from the frontend to the Express API
 * and returns the JSON responses.
 */

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function fetchStations() {
  const res = await fetch(`${API_BASE}/api/stations`);
  if (!res.ok) throw new Error(`Failed to fetch stations (${res.status})`);
  return res.json();
}

export async function fetchStationHistory(stationId, days = 30) {
  const res = await fetch(
    `${API_BASE}/api/stations/${stationId}/history?days=${days}`
  );
  if (!res.ok) throw new Error(`Failed to fetch history (${res.status})`);
  return res.json();
}

export async function fetchDashboard() {
  const res = await fetch(`${API_BASE}/api/dashboard`);
  if (!res.ok) throw new Error(`Failed to fetch dashboard (${res.status})`);
  return res.json();
}

export async function fetchAnalysis(stationId) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ station_id: stationId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Failed to analyze station (${res.status})`);
  return data;
}

export async function askQuestion(question) {
  const res = await fetch(`${API_BASE}/api/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Failed to get answer (${res.status})`);
  return data;
}
