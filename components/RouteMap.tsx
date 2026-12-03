"use client";

import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from "react-leaflet";
import type { MeetingPoint } from "../lib/milano";

/** Mappa di un percorso del club: la linea e il ritrovo. */
export default function RouteMap({ route, mp }: { route: [number, number][]; mp?: MeetingPoint }) {
  const lats = route.map((p) => p[0]);
  const lngs = route.map((p) => p[1]);
  const bounds: [[number, number], [number, number]] = [
    [Math.min(...lats), Math.min(...lngs)],
    [Math.max(...lats), Math.max(...lngs)],
  ];
  return (
    <MapContainer bounds={bounds} boundsOptions={{ padding: [24, 24] }} scrollWheelZoom={false} className="map route-map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Polyline positions={route} pathOptions={{ color: "#0a0a0b", weight: 7, opacity: 0.9 }} />
      <Polyline positions={route} pathOptions={{ color: "#ffffff", weight: 4 }} />
      {mp && (
        <CircleMarker center={[mp.lat, mp.lng]} radius={8} pathOptions={{ color: "#0a0a0b", fillColor: "#ffffff", fillOpacity: 1, weight: 3 }}>
          <Tooltip direction="top" offset={[0, -8]} permanent>
            {mp.name}
          </Tooltip>
        </CircleMarker>
      )}
    </MapContainer>
  );
}
