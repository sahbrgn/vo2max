import { describe, expect, it } from "vitest";
import { distanceKm } from "../lib/geo";
import { distanceFromHome, filterRuns, paceFit, recommendRuns, targetPace } from "../lib/match";
import { getMeetingPoint, MEETING_POINTS, NEIGHBORHOODS } from "../lib/milano";
import { buildSeed } from "../lib/seed";
import type { Run, Runner } from "../lib/types";

const me: Runner = {
  id: "me",
  name: "Test",
  easyPace: 340,
  marathonPace: 305,
  neighborhood: "navigli",
  createdAt: "2026-01-01T00:00:00Z",
};

const run = (over: Partial<Run>): Run => ({
  id: "x",
  title: "t",
  type: "easy",
  startsAt: "2026-12-06T07:00:00.000Z",
  meetingPoint: "darsena",
  distanceKm: 10,
  paceMin: 330,
  paceMax: 350,
  maxParticipants: 5,
  organizerId: "o",
  participants: ["o"],
  messages: [],
  createdAt: "2026-12-01T00:00:00Z",
  ...over,
});

const NOW = new Date("2026-12-01T10:00:00Z");

describe("geografia", () => {
  it("la distanza Duomo – Arco della Pace è circa 1,9 km", () => {
    const d = distanceKm({ lat: 45.4642, lng: 9.19 }, getMeetingPoint("arco-pace")!);
    expect(d).toBeGreaterThan(1.7);
    expect(d).toBeLessThan(2.1);
  });

  it("quartieri, comuni e ritrovi sono tutti nell'area milanese", () => {
    for (const p of [...NEIGHBORHOODS, ...MEETING_POINTS]) {
      expect(distanceKm({ lat: 45.4642, lng: 9.19 }, p)).toBeLessThan(20);
    }
  });

  it("distanza da casa al ritrovo", () => {
    expect(distanceFromHome(me, { meetingPoint: "darsena" })!).toBeLessThan(1);
    expect(distanceFromHome(me, { meetingPoint: "idroscalo" })!).toBeGreaterThan(8);
  });
});

describe("compatibilità di ritmo", () => {
  it("usa il ritmo giusto per il tipo di uscita", () => {
    expect(targetPace(me, "easy")).toBe(340);
    expect(targetPace(me, "medio")).toBe(305);
    const lungo = targetPace(me, "lungo");
    expect(lungo).toBeLessThan(340);
    expect(lungo).toBeGreaterThan(305);
  });

  it("classifica perfetto / adatto / fuori", () => {
    expect(paceFit(me, { type: "easy", paceMin: 330, paceMax: 350 })).toBe("perfetto");
    expect(paceFit(me, { type: "easy", paceMin: 350, paceMax: 370 })).toBe("adatto");
    expect(paceFit(me, { type: "easy", paceMin: 270, paceMax: 290 })).toBe("fuori");
  });
});

describe("filtri", () => {
  it("esclude le uscite passate e quelle piene (tranne le mie)", () => {
    const runs = [
      run({ id: "passata", startsAt: "2026-11-30T07:00:00Z" }),
      run({ id: "piena", participants: ["a", "b", "c", "d", "e"] }),
      run({ id: "piena-mia", participants: ["me", "b", "c", "d", "e"] }),
      run({ id: "ok" }),
    ];
    expect(filterRuns(runs, { now: NOW }, me).map((r) => r.id)).toEqual(["piena-mia", "ok"]);
    expect(filterRuns(runs, { now: NOW, includeFull: true }, me)).toHaveLength(3);
  });

  it("filtra per giorno e orario di Milano", () => {
    const runs = [
      run({ id: "dom-mattina", startsAt: "2026-12-06T07:00:00Z" }), // dom 8:00
      run({ id: "mar-sera", startsAt: "2026-12-01T18:00:00Z" }), // mar 19:00
    ];
    expect(filterRuns(runs, { now: NOW, weekdays: [0] }).map((r) => r.id)).toEqual(["dom-mattina"]);
    expect(filterRuns(runs, { now: NOW, timeOfDay: "sera" }).map((r) => r.id)).toEqual(["mar-sera"]);
  });

  it("filtra per distanza da casa e compatibilità", () => {
    const runs = [
      run({ id: "vicina" }),
      run({ id: "lontana", meetingPoint: "idroscalo" }),
      run({ id: "veloce", paceMin: 250, paceMax: 270 }),
    ];
    expect(filterRuns(runs, { now: NOW, maxDistanceFromHome: 3 }, me).map((r) => r.id)).toEqual(["vicina", "veloce"]);
    expect(filterRuns(runs, { now: NOW, onlyCompatible: true }, me).map((r) => r.id)).toEqual(["vicina", "lontana"]);
  });
});

describe("dati di esempio e consigli", () => {
  const db = buildSeed(NOW);

  it("i riferimenti dei dati di esempio sono coerenti", () => {
    const ids = new Set(db.runners.map((r) => r.id));
    for (const r of db.runs) {
      expect(getMeetingPoint(r.meetingPoint)).toBeDefined();
      expect(ids.has(r.organizerId)).toBe(true);
      expect(r.participants).toContain(r.organizerId);
      r.participants.forEach((p) => expect(ids.has(p)).toBe(true));
      expect(r.participants.length).toBeLessThanOrEqual(r.maxParticipants);
      // Le uscite già fatte (con gli applausi) sono degli ultimi giorni.
      if (new Date(r.startsAt) <= NOW) expect(NOW.getTime() - new Date(r.startsAt).getTime()).toBeLessThan(7 * 86400_000);
      for (const c of r.cheers ?? []) {
        expect(r.participants).toContain(c.from);
        expect(r.participants).toContain(c.to);
        expect(c.from).not.toBe(c.to);
      }
    }
    expect(db.runs.filter((r) => new Date(r.startsAt) <= NOW)).toHaveLength(3);
  });

  it("consiglia solo uscite compatibili a cui non sono già iscritto", () => {
    const giulia = db.runners.find((r) => r.id === "u-giulia")!;
    const recs = recommendRuns(db.runs, giulia, NOW);
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      expect(r.participants).not.toContain(giulia.id);
      expect(paceFit(giulia, r)).not.toBe("fuori");
    }
  });
});

describe("runner dimostrativi", () => {
  it("l'elenco usato dal selettore coincide con i dati di esempio", async () => {
    const { DEMO_RUNNER_IDS } = await import("../lib/demo");
    expect(buildSeed(NOW).runners.map((r) => r.id)).toEqual(DEMO_RUNNER_IDS);
  });
});
