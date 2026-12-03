import { describe, expect, it } from "vitest";
import { demoLoop, inBand, nearestMeetingPoint, routeFromActivity, routeLength } from "../lib/routes";
import { buildStats, sessionsOf, weekStart } from "../lib/stats";
import type { Activity, Run } from "../lib/types";

// Giovedì 3 dicembre 2026, 12:00 a Milano.
const now = new Date("2026-12-03T11:00:00Z");

const activity = (id: string, startedAt: string, km: number, sec: number, over: Partial<Activity> = {}): Activity => ({
  id,
  runnerId: "me",
  source: "gpx",
  startedAt,
  distanceKm: km,
  durationSec: sec,
  route: [],
  createdAt: startedAt,
  ...over,
});

const run = (id: string, startsAt: string, km: number, present: string[], over: Partial<Run> = {}): Run => ({
  id,
  title: id,
  type: "easy",
  startsAt,
  meetingPoint: "arco-pace",
  distanceKm: km,
  paceMin: 330,
  paceMax: 360,
  maxParticipants: 10,
  organizerId: "a",
  participants: ["a", "me"],
  checkins: present.map((runnerId) => ({ runnerId, present: true })),
  messages: [],
  createdAt: startsAt,
  ...over,
});

describe("statistiche personali", () => {
  it("la settimana comincia il lunedì a Milano", () => {
    expect(weekStart(now).toISOString()).toBe("2026-11-29T23:00:00.000Z");
    expect(weekStart(new Date("2026-11-29T22:30:00Z")).toISOString()).toBe("2026-11-22T23:00:00.000Z");
  });

  it("corse caricate e uscite con c'ero, senza contare due volte quelle collegate", () => {
    const runs = [
      run("r1", "2026-12-01T18:00:00Z", 8, ["me"]),
      run("r2", "2026-11-24T18:00:00Z", 10, ["me"], { meetingPoint: "darsena" }),
      run("r3", "2026-11-20T18:00:00Z", 12, ["a"]),
      run("r4", "2026-12-10T18:00:00Z", 6, ["me"]),
    ];
    const acts = [activity("a1", "2026-12-01T18:05:00Z", 8.4, 8.4 * 340, { runId: "r1" }), activity("a2", "2026-11-28T07:30:00Z", 15, 15 * 330)];
    const s = sessionsOf(acts, runs, "me", now);
    expect(s.map((x) => [x.km, x.group, x.meetingPoint ?? null])).toEqual([
      [10, true, "darsena"],
      [15, false, null],
      [8.4, true, "arco-pace"],
    ]);
  });

  it("totali, settimane, record e abitudini", () => {
    const acts = [
      activity("a", "2026-12-02T06:30:00Z", 10, 3300), // questa settimana, 5:30
      activity("b", "2026-11-25T06:30:00Z", 21.1, 21.1 * 345), // scorsa
      activity("c", "2026-11-18T06:30:00Z", 6, 6 * 320),
      activity("d", "2026-11-17T06:30:00Z", 4, 4 * 290), // sotto i 5 km: non vale per il ritmo migliore
      activity("e", "2025-12-20T06:30:00Z", 30, 30 * 360), // l'anno scorso
    ];
    const st = buildStats(sessionsOf(acts, [], "me", now), now);
    expect(st.week).toEqual({ km: 10, runs: 1 });
    expect(st.month).toEqual({ km: 10, runs: 1 });
    expect(st.year).toEqual({ km: 41.1, runs: 4 });
    expect(st.total).toEqual({ km: 71.1, runs: 5, group: 0 });
    expect(st.weeks).toHaveLength(12);
    expect(st.weeks.slice(-3).map((w) => [w.km, w.runs])).toEqual([
      [10, 2],
      [21.1, 1],
      [10, 1],
    ]);
    expect(st.streak).toBe(3);
    expect(st.longest).toEqual({ km: 30, at: "2025-12-20T06:30:00Z" });
    expect(st.bestPace).toEqual({ pace: 320, km: 6, at: "2026-11-18T06:30:00Z" });
    expect(st.bestWeek?.km).toBe(30);
    expect(st.favoriteTime).toBe("mattina");
    expect(st.pace30).toBe(Math.round((3300 + 21.1 * 345 + 6 * 320 + 4 * 290) / 41.1));
  });

  it("la serie non si rompe se questa settimana non ho ancora corso", () => {
    const acts = [activity("a", "2026-11-26T06:30:00Z", 5, 1700), activity("b", "2026-11-19T06:30:00Z", 5, 1700)];
    expect(buildStats(sessionsOf(acts, [], "me", now), now).streak).toBe(2);
    expect(buildStats([], now).streak).toBe(0);
  });
});

describe("percorsi del club", () => {
  const loop = demoLoop(45.4727, 9.1765, 6);

  it("anello dimostrativo della lunghezza giusta", () => {
    expect(routeLength(loop)).toBeGreaterThan(5.5);
    expect(routeLength(loop)).toBeLessThan(6.8);
  });

  it("da una corsa: nome, ritrovo più vicino alla partenza, niente corse senza GPS o lontane", () => {
    const a = activity("x", "2026-11-30T07:00:00Z", 6.1, 2000, { route: loop, elevationGain: 10 });
    const r = routeFromActivity(a, "  Giro del Sempione ");
    expect(r.ok && r.value).toEqual({ name: "Giro del Sempione", meetingPoint: nearestMeetingPoint(loop[0][0], loop[0][1]).mp.id, distanceKm: 6.1, elevationGain: 10, route: loop });
    expect(routeFromActivity(a, "ab").ok).toBe(false);
    expect(routeFromActivity({ ...a, route: loop.slice(0, 5) }, "Giro").ok).toBe(false);
    const far = loop.map(([la, ln]) => [la + 1, ln] as [number, number]);
    expect(routeFromActivity({ ...a, route: far }, "Giro")).toMatchObject({ ok: false, error: "Il percorso parte lontano dai ritrovi del club." });
  });

  it("filtro per distanza", () => {
    expect([5, 8, 8.1, 15, 21].filter((k) => inBand(k, "corti"))).toEqual([5, 8]);
    expect([5, 8, 8.1, 15, 21].filter((k) => inBand(k, "medi"))).toEqual([8.1, 15]);
    expect([5, 8, 8.1, 15, 21].filter((k) => inBand(k, "lunghi"))).toEqual([21]);
  });
});
