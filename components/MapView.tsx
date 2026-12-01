"use client";

import Link from "next/link";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import { filterRuns } from "../lib/match";
import { CITY, MEETING_POINTS, getNeighborhood, meetingPointPlace } from "../lib/milano";
import { formatPaceRange } from "../lib/pace";
import { formatDayShort, formatTime } from "../lib/time";
import type { Run, Runner } from "../lib/types";

export default function MapView({ runs, me }: { runs: Run[]; me: Runner | null }) {
  const upcoming = filterRuns(runs, { includeFull: true });
  const home = me ? getNeighborhood(me.neighborhood) : undefined;

  return (
    <MapContainer center={[CITY.center.lat, CITY.center.lng]} zoom={home?.kind === "comune" ? 11 : 12} scrollWheelZoom className="map">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {home && (
        <CircleMarker
          center={[home.lat, home.lng]}
          radius={8}
          pathOptions={{ color: "#1d4ed8", fillColor: "#3b82f6", fillOpacity: 0.9, weight: 2 }}
        >
          <Popup>
            {home.kind === "comune" ? "Il tuo comune" : "Il tuo quartiere"}: {home.name}
          </Popup>
        </CircleMarker>
      )}
      {MEETING_POINTS.map((mp) => {
        const here = upcoming.filter((r) => r.meetingPoint === mp.id);
        return (
          <CircleMarker
            key={mp.id}
            center={[mp.lat, mp.lng]}
            radius={here.length ? 9 + Math.min(here.length, 4) * 2 : 6}
            pathOptions={{
              color: "#0f766e",
              fillColor: here.length ? "#14b8a6" : "#99a3a1",
              fillOpacity: 0.85,
              weight: 2,
            }}
          >
            <Popup>
              <strong>{mp.name}</strong> <span style={{ color: "#666" }}>· {meetingPointPlace(mp)}</span>
              <p style={{ margin: "6px 0" }}>{mp.notes}</p>
              {here.length === 0 ? (
                <em>Nessuna uscita in programma.</em>
              ) : (
                <ul style={{ paddingLeft: 16, margin: 0 }}>
                  {here.map((r) => (
                    <li key={r.id}>
                      <Link href={`/uscite/${r.id}`}>{r.title}</Link>
                      <br />
                      {formatDayShort(r.startsAt)} {formatTime(r.startsAt)} · {formatPaceRange(r.paceMin, r.paceMax)}
                    </li>
                  ))}
                </ul>
              )}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
