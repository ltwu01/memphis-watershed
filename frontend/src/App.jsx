import { useEffect, useState } from "react";
import { fetchStations } from "./api";
import MapView from "./components/MapView";
import StationList from "./components/StationList";
import StationDetail from "./components/StationDetail";
import DashboardCards from "./components/DashboardCards";
import AskWatershed from "./components/AskWatershed";
import "./app.css";

export default function App() {
  const [stations, setStations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchStations()
      .then(setStations)
      .catch((err) => setError(err.message));
  }, []);

  const selectedStation = stations.find((s) => s.station_id === selectedId) || null;

  return (
    <div className="app">
      <header className="hero">
        <div className="hero__gauge" aria-hidden="true">
          <span></span><span></span><span></span><span></span><span></span>
        </div>
        <div>
          <p className="hero__eyebrow">Live gauge network</p>
          <h1>Memphis Watershed Monitor</h1>
          <p className="hero__sub">
            Real-time readings from {stations.length || "…"} USGS stations across
            the Wolf River, Nonconnah Creek, and the Mississippi River at Memphis.
          </p>
        </div>
      </header>

      {error && (
        <p className="app__error">
          Couldn't reach the API at the configured URL. Make sure the Express
          server is running. ({error})
        </p>
      )}

      <DashboardCards />

      <main className="layout">
        <aside className="layout__sidebar">
          <StationList
            stations={stations}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </aside>
        <div className="layout__map">
          <MapView
            stations={stations}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </div>
        <div className="layout__detail">
          <StationDetail station={selectedStation} />
        </div>
      </main>

      <AskWatershed />
    </div>
  );
}
