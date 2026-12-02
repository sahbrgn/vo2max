import { TrackError, type Track, type TrackPoint } from "./types";

const num = (s: string | undefined) => (s === undefined ? undefined : Number.isFinite(Number(s)) ? Number(s) : undefined);
const tag = (body: string, name: string) => body.match(new RegExp(`<(?:\\w+:)?${name}>\\s*([^<]*?)\\s*</(?:\\w+:)?${name}>`))?.[1];
const time = (s: string | undefined) => {
  const t = s ? Date.parse(s) : NaN;
  return Number.isFinite(t) ? t : undefined;
};

/** GPX (Strava, Garmin Connect, Coros, app per Apple Watch): i punti <trkpt>. */
export function parseGpx(text: string): Track {
  if (!/<gpx[\s>]/i.test(text)) throw new TrackError("Il file GPX non è valido.");
  const points: TrackPoint[] = [];
  const re = /<(?:\w+:)?trkpt\b([^>]*?)(\/>|>([\s\S]*?)<\/(?:\w+:)?trkpt>)/g;
  for (const m of text.matchAll(re)) {
    const attrs = m[1];
    const lat = num(attrs.match(/\blat\s*=\s*["']([^"']+)/)?.[1]);
    const lon = num(attrs.match(/\blon\s*=\s*["']([^"']+)/)?.[1]);
    const body = m[3] ?? "";
    points.push({ lat, lon, t: time(tag(body, "time")), ele: num(tag(body, "ele")) });
  }
  const type = tag(text.match(/<(?:\w+:)?trk>([\s\S]*?)<(?:\w+:)?trkseg/)?.[1] ?? "", "type");
  return { points, sport: type?.toLowerCase() };
}

/** TCX (Garmin Connect "Esporta in TCX"): i <Trackpoint> e i totali dei giri. */
export function parseTcx(text: string): Track {
  if (!/<TrainingCenterDatabase[\s>]/.test(text)) throw new TrackError("Il file TCX non è valido.");
  const points: TrackPoint[] = [];
  for (const m of text.matchAll(/<Trackpoint>([\s\S]*?)<\/Trackpoint>/g)) {
    const b = m[1];
    points.push({
      t: time(tag(b, "Time")),
      lat: num(tag(b, "LatitudeDegrees")),
      lon: num(tag(b, "LongitudeDegrees")),
      d: num(tag(b, "DistanceMeters")),
      ele: num(tag(b, "AltitudeMeters")),
    });
  }
  let timerSec = 0;
  let distanceM = 0;
  for (const lap of text.matchAll(/<Lap\b[^>]*>([\s\S]*?)<\/Lap>/g)) {
    // I totali del giro sono prima della traccia: non confonderli con quelli dei punti.
    const head = lap[1].split("<Track>")[0];
    timerSec += num(tag(head, "TotalTimeSeconds")) ?? 0;
    distanceM += num(tag(head, "DistanceMeters")) ?? 0;
  }
  const sport = text.match(/<Activity\s+Sport="([^"]+)"/)?.[1]?.toLowerCase();
  return { points, timerSec: timerSec || undefined, distanceM: distanceM || undefined, sport };
}
