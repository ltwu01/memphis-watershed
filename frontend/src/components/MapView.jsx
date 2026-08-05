/**
 * Renders and styles the Leaflet Map
*/

import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Staff-gauge tick (vertical ruler marks on a real USGS river gauge)
// motif for map pins
function gaugeIcon(isSelected) {
  return L.divIcon({
    className: "",
    html: `
      <div class="gauge-marker ${isSelected ? "gauge-marker--selected" : ""}">
        <div class="gauge-marker__ticks">
          <span></span><span></span><span></span>
        </div>
        <div class="gauge-marker__dot"></div>
      </div>
    `,
    iconSize: [28, 40],
    iconAnchor: [14, 38],
    popupAnchor: [0, -36],
  });
}

// Pan/re-center the map when the selected station changes
function FlyToStation({ station }) {
  const map = useMap();
  if (station) {
    map.flyTo([station.latitude, station.longitude], 12, { duration: 0.6 });
  }
  return null;
}

export default function MapView({ stations, selectedId, onSelect }) {
  const memphisCenter = [35.12, -89.97];

  return (
    <MapContainer
      center={memphisCenter}
      zoom={10}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        // Use CartoDB dark tiles
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
      />
      {stations.map((s) => (
        <Marker
          key={s.station_id}
          position={[s.latitude, s.longitude]}
          icon={gaugeIcon(s.station_id === selectedId)}
          eventHandlers={{ click: () => onSelect(s.station_id) }} // Update active station
        >
          <Popup>
            <strong>{s.name}</strong>
            <br />
            {s.river}
          </Popup>
        </Marker>
      ))}
      {selectedId && (
        <FlyToStation station={stations.find((s) => s.station_id === selectedId)} />
      )}
    </MapContainer>
  );
}
