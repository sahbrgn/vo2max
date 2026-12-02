import { parseFit } from "./fit";
import { TrackError, type Track, type TrackPoint } from "./types";
import { parseGpx, parseTcx } from "./xml";
import { unzipTrack } from "./zip";

export { TrackError } from "./types";
export type { Track, TrackPoint } from "./types";
export { parseFit, parseGpx, parseTcx, unzipTrack };

/** Il riassunto che arriva al server: niente file, solo i numeri e un percorso leggero. */
export interface ActivitySummary {
  startedAt: string;
  distanceKm: number;
  /** Tempo in movimento, in secondi (senza le pause). */
  durationSec: number;
  elevationGain?: number;
  /** Percorso semplificato [lat, lon], senza i primi e gli ultimi metri (privacy). */
  route: [number, number][];
  source: "gpx" | "tcx" | "fit";
}

/** Metri tolti all'inizio e alla fine del percorso: spesso si parte da casa. */
export const PRIVACY_TRIM_M = 200;
export const MAX_ROUTE_POINTS = 300;

const R = 6371_000;
export function haversineM(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const hasPos = (p: TrackPoint): p is TrackPoint & { lat: number; lon: number } =>
  p.lat !== undefined && p.lon !== undefined && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 && !(p.lat === 0 && p.lon === 0);

/** Oltre questa velocità (54 km/h) un tratto è un salto del GPS, non corsa. */
const MAX_SPEED = 15;

/** Dai punti grezzi ai numeri della corsa. */
export function summarize(track: Track, source: ActivitySummary["source"]): ActivitySummary {
  const pts = track.points;
  const gps = pts.filter(hasPos);

  // Distanza: quella dell'orologio, se c'è; altrimenti somma dei tratti GPS (senza i salti).
  let gpsM = 0;
  const cum: number[] = gps.length ? [0] : [];
  for (let i = 1; i < gps.length; i++) {
    const seg = haversineM([gps[i - 1].lat, gps[i - 1].lon], [gps[i].lat, gps[i].lon]);
    const dt = gps[i].t !== undefined && gps[i - 1].t !== undefined ? (gps[i].t! - gps[i - 1].t!) / 1000 : undefined;
    if (!(dt !== undefined && dt > 0 && seg / dt > MAX_SPEED)) gpsM += seg;
    cum.push(gpsM);
  }
  const deviceM = track.distanceM ?? Math.max(0, ...pts.map((p) => p.d ?? 0));
  const distanceM = deviceM > 0 ? deviceM : gpsM;
  if (distanceM < 200) throw new TrackError("Nel file non trovo una corsa: manca la distanza o il percorso.");

  // Tempo in movimento: quello dell'orologio, se c'è; altrimenti i tratti senza pause.
  const timed = pts.filter((p) => p.t !== undefined);
  let durationSec = track.timerSec ?? 0;
  if (!durationSec && timed.length > 1) {
    for (let i = 1; i < timed.length; i++) {
      const a = timed[i - 1];
      const b = timed[i];
      const dt = (b.t! - a.t!) / 1000;
      if (dt <= 0 || dt > 30) continue;
      const seg =
        a.d !== undefined && b.d !== undefined
          ? b.d - a.d
          : hasPos(a) && hasPos(b)
            ? haversineM([a.lat, a.lon], [b.lat, b.lon])
            : dt;
      if (seg / dt >= 0.5) durationSec += dt;
    }
  }
  if (durationSec < 60) throw new TrackError("Nel file non trovo i tempi della corsa.");

  const startMs = track.startMs ?? timed[0]?.t;
  if (!startMs) throw new TrackError("Nel file non c'è la data della corsa.");

  // Dislivello: quello dell'orologio, o le salite sommate con una soglia contro il rumore.
  let ascent = track.ascentM;
  if (ascent === undefined) {
    const eles = pts.map((p) => p.ele).filter((e): e is number => e !== undefined);
    if (eles.length > 1) {
      ascent = 0;
      let base = eles[0];
      for (const e of eles) {
        if (e - base >= 3) {
          ascent += e - base;
          base = e;
        } else if (e < base) base = e;
      }
    }
  }

  return {
    startedAt: new Date(startMs).toISOString(),
    distanceKm: Math.round(distanceM / 10) / 100,
    durationSec: Math.round(durationSec),
    elevationGain: ascent !== undefined ? Math.round(ascent) : undefined,
    route: simplifyRoute(gps.map((p) => [p.lat, p.lon] as [number, number]), cum),
    source,
  };
}

/** Toglie i primi e gli ultimi metri e tiene al massimo MAX_ROUTE_POINTS punti, a passo regolare. */
export function simplifyRoute(coords: [number, number][], cum: number[]): [number, number][] {
  if (coords.length < 2) return [];
  const total = cum[cum.length - 1];
  const trim = total > PRIVACY_TRIM_M * 5 ? PRIVACY_TRIM_M : 0;
  const step = Math.max(5, (total - 2 * trim) / (MAX_ROUTE_POINTS - 1));
  const out: [number, number][] = [];
  let next = trim;
  for (let i = 0; i < coords.length; i++) {
    if (cum[i] < trim || cum[i] > total - trim) continue;
    if (cum[i] >= next || i === coords.length - 1) {
      out.push([Math.round(coords[i][0] * 1e5) / 1e5, Math.round(coords[i][1] * 1e5) / 1e5]);
      next = cum[i] + step;
    }
  }
  return out.slice(0, MAX_ROUTE_POINTS);
}

/** Legge un file scelto dall'utente (.gpx, .tcx, .fit o .zip di Garmin Connect). */
export async function readTrackFile(name: string, data: ArrayBuffer): Promise<ActivitySummary> {
  let lower = name.toLowerCase();
  if (lower.endsWith(".zip")) {
    const inner = await unzipTrack(data);
    lower = inner.name.toLowerCase();
    data = inner.data;
  }
  let track: Track;
  let source: ActivitySummary["source"];
  if (lower.endsWith(".fit")) {
    track = parseFit(data);
    source = "fit";
  } else if (lower.endsWith(".gpx") || lower.endsWith(".tcx")) {
    const text = new TextDecoder().decode(data);
    source = lower.endsWith(".gpx") ? "gpx" : "tcx";
    track = source === "gpx" ? parseGpx(text) : parseTcx(text);
  } else {
    throw new TrackError("Formato non supportato: carica un file .gpx, .fit, .tcx o lo zip di Garmin Connect.");
  }
  if (track.sport && /cycl|bik|ride|swim/.test(track.sport)) throw new TrackError("Questa attività non è una corsa.");
  return summarize(track, source);
}
