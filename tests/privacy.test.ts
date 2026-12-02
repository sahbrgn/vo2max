import { describe, expect, it } from "vitest";
import { publicRun, publicRunner, publicState } from "../lib/privacy";
import { filterRuns } from "../lib/match";
import { safetyTags, visibleRuns, womenOnlyLocked } from "../lib/safety";
import type { Run, Runner } from "../lib/types";
import { validateRun } from "../lib/validate";

const runner = (id: string, gender?: Runner["gender"]): Runner => ({
  id,
  name: id,
  easyPace: 330,
  marathonPace: 300,
  neighborhood: "isola",
  gender,
  createdAt: "2026-01-01T00:00:00Z",
});

const run = (extra: Partial<Run> = {}): Run => ({
  id: "r1",
  title: "Test",
  type: "easy",
  startsAt: "2099-01-01T08:00:00Z",
  meetingPoint: "darsena",
  distanceKm: 10,
  paceMin: 320,
  paceMax: 340,
  maxParticipants: 10,
  organizerId: "org",
  participants: ["org", "in"],
  messages: [],
  createdAt: "2026-01-01T00:00:00Z",
  ...extra,
});

describe("privacy", () => {
  it("il punto esatto lo vedono solo gli iscritti", () => {
    const r = run({ meetingDetail: "Sotto l'arco" });
    expect(publicRun(r, "in").meetingDetail).toBe("Sotto l'arco");
    expect(publicRun(r, "out").meetingDetail).toBeUndefined();
    expect(publicRun(r, "out").hasMeetingDetail).toBe(true);
    expect(publicRun(r, null).meetingDetail).toBeUndefined();
    expect(publicRun(run(), "out").hasMeetingDetail).toBeUndefined();
  });

  it("il genere resta solo nel proprio profilo", () => {
    expect(publicRunner(runner("a", "donna"), "a").gender).toBe("donna");
    expect(publicRunner(runner("a", "donna"), "b").gender).toBeUndefined();
    const s = publicState({ runners: [runner("a", "donna"), runner("b", "uomo")], runs: [run({ meetingDetail: "x" })] }, "b");
    expect(s.runners.map((r) => r.gender)).toEqual([undefined, "uomo"]);
    expect(s.runs[0].meetingDetail).toBeUndefined();
  });
});

describe("sicurezza e fiducia", () => {
  it("badge, blocco solo donne e filtri", () => {
    const r = run({ womenOnly: true, beginner: true, noDrop: true });
    expect(safetyTags(r)).toEqual(["womenOnly", "beginner", "noDrop"]);
    expect(womenOnlyLocked(r, runner("x", "uomo"))).toBe(true);
    expect(womenOnlyLocked(r, runner("x"))).toBe(true);
    expect(womenOnlyLocked(r, runner("x", "donna"))).toBe(false);
    expect(womenOnlyLocked(r, null)).toBe(false);
    const runs = [r, run({ id: "r2" })];
    expect(filterRuns(runs, { safety: ["beginner"] }).map((x) => x.id)).toEqual(["r1"]);
    expect(filterRuns(runs, {}).length).toBe(2);
    expect(visibleRuns(runs, new Set(["org"]))).toEqual([]);
    expect(visibleRuns(runs, new Set()).length).toBe(2);
  });

  it("le uscite per principianti hanno sempre 'Nessuno resta indietro'", () => {
    const base = {
      title: "Prima uscita",
      type: "easy",
      startsAt: "2099-01-01T08:00:00Z",
      meetingPoint: "darsena",
      distanceKm: 5,
      paceMin: 360,
      paceMax: 420,
      maxParticipants: 10,
    };
    const v = validateRun({ ...base, beginner: true });
    expect(v.ok && v.value.noDrop).toBe(true);
    const plain = validateRun({ ...base, womenOnly: "si" });
    expect(plain.ok && plain.value.womenOnly).toBe(false);
  });
});
