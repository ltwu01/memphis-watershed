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
