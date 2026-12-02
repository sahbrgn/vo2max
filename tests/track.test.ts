import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { formatDuration, matchRun, presentIds, validateActivity } from "../lib/activity";
import { MAX_ROUTE_POINTS, parseFit, parseGpx, parseTcx, readTrackFile, summarize, TrackError } from "../lib/track";
import type { Run } from "../lib/types";

const START = Date.parse("2026-12-01T18:02:00Z");
/** Un giro di ~6 km: 2000 punti al secondo, a 3 m/s, con una pausa di 2 minuti a metà. */
function points() {
  const out: { lat: number; lon: number; t: number; ele: number }[] = [];
  let t = START;
  for (let i = 0; i < 2000; i++) {
    const a = (i / 2000) * 2 * Math.PI;
    out.push({ lat: 45.4755 + 0.009 * Math.sin(a), lon: 9.1725 + 0.0128 * (1 - Math.cos(a)), t, ele: 120 + 5 * Math.sin(a * 3) });
    t += i === 1000 ? 120_000 : 1000;
  }
  return out;
}

const gpx = (type = "running") =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Corsa</name><type>${type}</type><trkseg>` +
  points()
    .map((p) => `<trkpt lat="${p.lat}" lon="${p.lon}"><ele>${p.ele.toFixed(1)}</ele><time>${new Date(p.t).toISOString()}</time></trkpt>`)
    .join("") +
  `</trkseg></trk></gpx>`;

const tcx = () =>
  `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>x</Id>` +
  `<Lap StartTime="2026-12-01T18:02:00Z"><TotalTimeSeconds>1999</TotalTimeSeconds><DistanceMeters>6100</DistanceMeters><Track>` +
  points()
    .map(
      (p, i) =>
        `<Trackpoint><Time>${new Date(p.t).toISOString()}</Time><Position><LatitudeDegrees>${p.lat}</LatitudeDegrees><LongitudeDegrees>${p.lon}</LongitudeDegrees></Position><DistanceMeters>${(i * 3.05).toFixed(1)}</DistanceMeters></Trackpoint>`,
    )
    .join("") +
  `</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

/** Un piccolo file FIT scritto a mano: record (anche con orario compresso), session e un campo sviluppatore. */
function fit(): ArrayBuffer {
  const bytes: number[] = [];
  const u8 = (n: number) => bytes.push(n & 0xff);
  const u16 = (n: number) => (u8(n), u8(n >> 8));
  const u32 = (n: number) => (u16(n & 0xffff), u16(n >>> 16));
  const semi = (deg: number) => Math.round((deg / 180) * 2 ** 31) | 0;
  const fitTs = (ms: number) => Math.round((ms - 631065600_000) / 1000);
  const def = (local: number, global: number, fields: [number, number, number][], dev = 0) => {
    u8(0x40 | local | (dev ? 0x20 : 0));
    u8(0);
    u8(0);
    u16(global);
    u8(fields.length);
    for (const f of fields) f.forEach(u8);
    if (dev) {
      u8(1);
      [0, dev, 0].forEach(u8);
    }
  };
  def(0, 20, [[253, 4, 0x86], [0, 4, 0x85], [1, 4, 0x85], [5, 4, 0x86]]);
  def(2, 20, [[0, 4, 0x85], [1, 4, 0x85], [5, 4, 0x86]]);
  const pts = points();
  let last = 0;
  pts.forEach((p, i) => {
    const ts = fitTs(p.t);
    if (i % 2 === 1 && ts - last < 31) {
      // orario compresso: solo i 5 bit bassi
      u8(0x80 | (2 << 5) | (ts & 0x1f));
    } else {
      u8(0);
      u32(ts);
    }
    last = ts;
    u32(semi(p.lat));
    u32(semi(p.lon));
    u32(Math.round(i * 305));
  });
  def(1, 18, [[2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [22, 2, 0x84], [5, 1, 0x00]], 2);
  u8(1);
  u32(fitTs(START));
  u32(2120_000);
  u32(1999_000);
  u32(610_000);
  u16(31);
  u8(1);
  u16(0xbeef); // campo sviluppatore, da saltare
  const head = [14, 0x20, 0x34, 0x08, ...[0, 0, 0, 0], 0x2e, 0x46, 0x49, 0x54, 0, 0];
  const out = new Uint8Array(head.length + bytes.length + 2);
  out.set(head);
  new DataView(out.buffer).setUint32(4, bytes.length, true);
  out.set(bytes, head.length);
  return out.buffer;
}

/** Uno zip con un solo file (compressione deflate), come quello di Garmin Connect. */
function zip(name: string, data: Uint8Array): ArrayBuffer {
  const comp = deflateRawSync(data);
  const nameB = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nameB.length + comp.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(8, 8, true);
  lv.setUint32(18, comp.length, true);
  lv.setUint32(22, data.length, true);
  lv.setUint16(26, nameB.length, true);
  local.set(nameB, 30);
  local.set(comp, 30 + nameB.length);
  const cd = new Uint8Array(46 + nameB.length);
  const cv = new DataView(cd.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(10, 8, true);
  cv.setUint32(20, comp.length, true);
  cv.setUint32(24, data.length, true);
  cv.setUint16(28, nameB.length, true);
  cv.setUint32(42, 0, true);
  cd.set(nameB, 46);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, cd.length, true);
  ev.setUint32(16, local.length, true);
  const all = new Uint8Array(local.length + cd.length + end.length);
  all.set(local);
  all.set(cd, local.length);
  all.set(end, local.length + cd.length);
  return all.buffer;
}

const enc = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer;

describe("lettura dei file delle corse", () => {
  it("GPX: distanza dal percorso, tempo senza la pausa, privacy all'inizio e alla fine", () => {
    const s = summarize(parseGpx(gpx()), "gpx");
    expect(s.startedAt).toBe("2026-12-01T18:02:00.000Z");
    expect(s.distanceKm).toBeGreaterThan(5.8);
    expect(s.distanceKm).toBeLessThan(6.4);
    expect(s.durationSec).toBe(1998); // la pausa di 2 minuti non conta
    expect(s.elevationGain).toBeGreaterThan(10);
    expect(s.route.length).toBeGreaterThan(100);
    expect(s.route.length).toBeLessThanOrEqual(MAX_ROUTE_POINTS);
    // Il primo punto salvato è ad almeno ~200 m dalla partenza.
    const [lat, lon] = s.route[0];
    const dist = Math.hypot((lat - 45.4755) * 111_000, (lon - 9.1725) * 78_000);
    expect(dist).toBeGreaterThan(180);
  });

  it("TCX: usa distanza e tempo dei giri", () => {
    const s = summarize(parseTcx(tcx()), "tcx");
    expect(s.distanceKm).toBe(6.1);
    expect(s.durationSec).toBe(1999);
  });

  it("FIT: punti, orari compressi, totali della sessione", () => {
    const track = parseFit(fit());
    expect(track.points).toHaveLength(2000);
    expect(track.points[1].t! - track.points[0].t!).toBe(1000);
    expect(track.points[0].lat).toBeCloseTo(45.4755, 5);
    expect(track.sport).toBe("running");
    const s = summarize(track, "fit");
    expect(s).toMatchObject({ startedAt: "2026-12-01T18:02:00.000Z", distanceKm: 6.1, durationSec: 1999, elevationGain: 31 });
  });

  it("zip di Garmin Connect con dentro il FIT", async () => {
    const s = await readTrackFile("activity_123.zip", zip("123_ACTIVITY.fit", new Uint8Array(fit())));
    expect(s).toMatchObject({ source: "fit", distanceKm: 6.1 });
  });

  it("rifiuta bici, file sbagliati e corse senza dati", async () => {
    await expect(readTrackFile("giro.gpx", enc(gpx("cycling")))).rejects.toThrow("non è una corsa");
    await expect(readTrackFile("foto.jpg", enc("x"))).rejects.toThrow("Formato non supportato");
    await expect(readTrackFile("rotto.fit", enc("ciao"))).rejects.toBeInstanceOf(TrackError);
    await expect(readTrackFile("vuoto.gpx", enc("<gpx></gpx>"))).rejects.toThrow("non trovo una corsa");
  });
});

describe("controllo della corsa sul server", () => {
  const ok = { source: "gpx", startedAt: "2026-12-01T18:02:00Z", distanceKm: 8, durationSec: 2880, route: [[45.47, 9.17]] };
  const now = new Date("2026-12-02T10:00:00Z");

  it("accetta una corsa normale e arrotonda", () => {
    const v = validateActivity({ ...ok, distanceKm: 8.123456, route: [[45.4712345, 9.1798765]] }, now);
    expect(v).toMatchObject({ ok: true, value: { distanceKm: 8.12, route: [[45.47123, 9.17988]] } });
  });

  it("rifiuta corse impossibili", () => {
    expect(validateActivity({ ...ok, durationSec: 600 }, now)).toMatchObject({ ok: false, error: expect.stringContaining("bici") });
    expect(validateActivity({ ...ok, startedAt: "2026-12-03T10:00:00Z" }, now)).toMatchObject({ ok: false });
    expect(validateActivity({ ...ok, source: "polar" }, now)).toMatchObject({ ok: false });
    expect(validateActivity({ ...ok, route: [[200, 9]] }, now)).toMatchObject({ ok: false });
    expect(validateActivity({ ...ok, route: Array(301).fill([45, 9]) }, now)).toMatchObject({ ok: false });
  });
});

describe("collegamento all'uscita", () => {
  const run = (id: string, startsAt: string, participants = ["a"]) => ({ id, startsAt, participants }) as unknown as Run;
  const runs = [run("r1", "2026-12-01T18:00:00Z"), run("r2", "2026-12-01T19:30:00Z"), run("r3", "2026-12-01T18:00:00Z", ["b"])];

  it("sceglie l'uscita più vicina a cui ero iscritto", () => {
    expect(matchRun(runs, "a", "2026-12-01T18:05:00Z")?.id).toBe("r1");
    expect(matchRun(runs, "a", "2026-12-01T19:20:00Z")?.id).toBe("r2");
    expect(matchRun(runs, "b", "2026-12-01T18:05:00Z")?.id).toBe("r3");
    expect(matchRun(runs, "a", "2026-12-01T12:00:00Z")).toBeUndefined();
  });

  it("conta solo i c'ero degli iscritti", () => {
    const r = { participants: ["a", "b"], checkins: [{ runnerId: "a", present: true }, { runnerId: "b", present: false }, { runnerId: "x", present: true }] } as unknown as Run;
    expect([...presentIds(r)]).toEqual(["a"]);
  });

  it("formatta il tempo", () => {
    expect(formatDuration(2883)).toBe("48:03");
    expect(formatDuration(3735)).toBe("1:02:15");
  });
});
