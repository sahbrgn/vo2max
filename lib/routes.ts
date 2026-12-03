import { distanceKm } from "./geo";
import { MEETING_POINTS, type MeetingPoint } from "./milano";
import type { Activity, ClubRoute } from "./types";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type ClubRouteInput = Pick<ClubRoute, "name" | "meetingPoint" | "distanceKm" | "elevationGain" | "route">;

/** Un percorso del club deve partire entro questa distanza da un ritrovo. */
export const MAX_START_FROM_POINT_KM = 2;
export const MIN_ROUTE_POINTS = 10;

/** Il ritrovo più vicino a un punto, con la distanza in km. */
export function nearestMeetingPoint(lat: number, lng: number): { mp: MeetingPoint; km: number } {
  return MEETING_POINTS.map((mp) => ({ mp, km: distanceKm({ lat, lng }, mp) })).sort((a, b) => a.km - b.km)[0];
}

/** Da una mia corsa registrata a un percorso del club. */
export function routeFromActivity(activity: Activity, rawName: unknown): Result<ClubRouteInput> {
  const name = typeof rawName === "string" ? rawName.trim().slice(0, 60) : "";
  if (name.length < 3) return { ok: false, error: "Dai un nome al percorso." };
  if (activity.route.length < MIN_ROUTE_POINTS) return { ok: false, error: "Questa corsa non ha il percorso GPS." };
  const [lat, lng] = activity.route[0];
  const near = nearestMeetingPoint(lat, lng);
  if (near.km > MAX_START_FROM_POINT_KM) return { ok: false, error: "Il percorso parte lontano dai ritrovi del club." };
  return {
    ok: true,
    value: {
      name,
      meetingPoint: near.mp.id,
      distanceKm: activity.distanceKm,
      elevationGain: activity.elevationGain,
      route: activity.route,
    },
  };
}

export type DistanceBand = "tutti" | "corti" | "medi" | "lunghi";
export const DISTANCE_BANDS: { key: DistanceBand; label: string }[] = [
  { key: "tutti", label: "Tutti" },
  { key: "corti", label: "Fino a 8 km" },
  { key: "medi", label: "8–15 km" },
  { key: "lunghi", label: "Oltre 15 km" },
];

export function inBand(km: number, band: DistanceBand): boolean {
  if (band === "corti") return km <= 8;
  if (band === "medi") return km > 8 && km <= 15;
  if (band === "lunghi") return km > 15;
  return true;
}

/** Percorso ad anello di circa `km` intorno a un centro, con qualche curva (per i dati dimostrativi). */
export function demoLoop(lat: number, lng: number, km: number, ratio = 1.5, wobble = 0.08, seed = 1): [number, number][] {
  const n = 120;
  // Perimetro di un'ellisse (Ramanujan) con semiassi a = r·ratio, b = r.
  const per = (r: number) => {
    const a = r * ratio;
    const b = r;
    return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  };
  const r = km / per(1);
  const kLat = 1 / 111.2;
  const kLng = 1 / (111.2 * Math.cos((lat * Math.PI) / 180));
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = (i / n) * 2 * Math.PI;
    const w = 1 + wobble * Math.sin(3 * t + seed) + wobble * 0.6 * Math.sin(7 * t + seed * 2);
    const x = Math.cos(t) * r * ratio * w;
    const y = Math.sin(t) * r * w;
    return [Math.round((lat + y * kLat) * 1e5) / 1e5, Math.round((lng + x * kLng) * 1e5) / 1e5] as [number, number];
  });
}

/** Andata e ritorno lungo una linea (es. l'alzaia di un naviglio). */
export function demoOutAndBack(points: [number, number][], steps = 25): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([Math.round((a[0] + (b[0] - a[0]) * t) * 1e5) / 1e5, Math.round((a[1] + (b[1] - a[1]) * t) * 1e5) / 1e5]);
    }
  }
  out.push(points[points.length - 1]);
  // Il ritorno corre un po' a lato, così si vede la doppia linea.
  const back = [...out].reverse().map(([la, ln]) => [Math.round((la - 0.00025) * 1e5) / 1e5, Math.round((ln + 0.0002) * 1e5) / 1e5] as [number, number]);
  return [...out, ...back];
}

/** Lunghezza di un percorso in km. */
export function routeLength(route: [number, number][]): number {
  let km = 0;
  for (let i = 1; i < route.length; i++) km += distanceKm({ lat: route[i - 1][0], lng: route[i - 1][1] }, { lat: route[i][0], lng: route[i][1] });
  return km;
}
