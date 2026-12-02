import { TrackError, type Track, type TrackPoint } from "./types";

/** I file FIT contano i secondi dal 31/12/1989. */
const FIT_EPOCH_MS = 631065600_000;
const SEMI = 180 / 2 ** 31;
const SPORTS: Record<number, string> = { 1: "running", 2: "cycling", 5: "swimming", 11: "walking", 17: "hiking" };

interface Field {
  num: number;
  size: number;
  type: number;
}
interface Def {
  global: number;
  little: boolean;
  fields: Field[];
  devSize: number;
}

/** Legge un intero del tipo FIT indicato; null se è il valore "non valido". */
function readInt(v: DataView, at: number, size: number, type: number, little: boolean): number | null {
  const base = type & 0x1f;
  const signed = base === 1 || base === 3 || base === 5;
  let n: number;
  if (size === 1) n = signed ? v.getInt8(at) : v.getUint8(at);
  else if (size === 2) n = signed ? v.getInt16(at, little) : v.getUint16(at, little);
  else if (size === 4) n = signed ? v.getInt32(at, little) : v.getUint32(at, little);
  else return null;
  const invalid = signed ? 2 ** (size * 8 - 1) - 1 : base >= 10 && base <= 12 ? 0 : 2 ** (size * 8) - 1;
  return n === invalid ? null : n;
}

/** FIT: il file originale di Garmin, Coros, Suunto, Wahoo. Legge i punti (record) e i totali (session). */
export function parseFit(buf: ArrayBuffer): Track {
  const v = new DataView(buf);
  if (buf.byteLength < 14) throw new TrackError("Il file FIT non è valido.");
  const headerSize = v.getUint8(0);
  const dataSize = v.getUint32(4, true);
  const sig = String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11));
  if (sig !== ".FIT" || (headerSize !== 12 && headerSize !== 14)) throw new TrackError("Il file FIT non è valido.");
  const end = Math.min(buf.byteLength, headerSize + dataSize);

  const defs = new Map<number, Def>();
  const points: TrackPoint[] = [];
  const track: Track = { points };
  let lastTs = 0;
  let pos = headerSize;

  while (pos < end) {
    const h = v.getUint8(pos++);
    let local: number;
    let compressedTs: number | null = null;
    if (h & 0x80) {
      local = (h >> 5) & 0x03;
      const off = h & 0x1f;
      compressedTs = (lastTs & ~0x1f) + off + (off < (lastTs & 0x1f) ? 0x20 : 0);
    } else if (h & 0x40) {
      local = h & 0x0f;
      const little = v.getUint8(pos + 1) === 0;
      const global = v.getUint16(pos + 2, little);
      const n = v.getUint8(pos + 4);
      pos += 5;
      const fields: Field[] = [];
      for (let i = 0; i < n; i++, pos += 3) fields.push({ num: v.getUint8(pos), size: v.getUint8(pos + 1), type: v.getUint8(pos + 2) });
      let devSize = 0;
      if (h & 0x20) {
        const nd = v.getUint8(pos++);
        for (let i = 0; i < nd; i++, pos += 3) devSize += v.getUint8(pos + 1);
      }
      defs.set(local, { global, little, fields, devSize });
      continue;
    } else {
      local = h & 0x0f;
    }

    const def = defs.get(local);
    if (!def) throw new TrackError("Il file FIT è danneggiato.");
    const values = new Map<number, number | null>();
    for (const f of def.fields) {
      if (pos + f.size > end) throw new TrackError("Il file FIT è danneggiato.");
      values.set(f.num, readInt(v, pos, f.size, f.type, def.little));
      pos += f.size;
    }
    pos += def.devSize;

    const ts = values.get(253) ?? compressedTs;
    if (ts != null) lastTs = ts;
    const get = (k: number) => values.get(k) ?? null;

    if (def.global === 20) {
      // record: un punto della traccia
      const lat = get(0);
      const lon = get(1);
      const d = get(5);
      const alt = get(78) ?? get(2);
      points.push({
        t: ts != null ? FIT_EPOCH_MS + ts * 1000 : undefined,
        lat: lat != null ? lat * SEMI : undefined,
        lon: lon != null ? lon * SEMI : undefined,
        d: d != null ? d / 100 : undefined,
        ele: alt != null ? alt / 5 - 500 : undefined,
      });
    } else if (def.global === 18) {
      // session: i totali (se ci sono più sessioni, si sommano)
      const start = get(2);
      if (start != null && track.startMs === undefined) track.startMs = FIT_EPOCH_MS + start * 1000;
      const timer = get(8) ?? get(7);
      if (timer != null) track.timerSec = (track.timerSec ?? 0) + timer / 1000;
      const dist = get(9);
      if (dist != null) track.distanceM = (track.distanceM ?? 0) + dist / 100;
      const asc = get(22);
      if (asc != null) track.ascentM = (track.ascentM ?? 0) + asc;
      const sport = get(5);
      if (sport != null && !track.sport) track.sport = SPORTS[sport] ?? `sport-${sport}`;
    }
  }
  return track;
}
