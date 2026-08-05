/**
 * Interactive sidebar for another way to navigate between stations
*/

export default function StationList({ stations, selectedId, onSelect }) {
  return (
    <ul className="station-list">
      {stations.map((s) => (
        <li key={s.station_id}>
          <button
            className={
              "station-list__item" +
              (s.station_id === selectedId ? " station-list__item--active" : "")
            }
            onClick={() => onSelect(s.station_id)}
          >
            <span className="station-list__tick" aria-hidden="true" />
            <span>
              <span className="station-list__name">{s.name}</span>
              <span className="station-list__river">{s.river}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
