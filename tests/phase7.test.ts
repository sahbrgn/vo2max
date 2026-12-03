import { describe, expect, it } from "vitest";
import { buddiesOf, namesLine } from "../lib/buddies";
import { groupOf, nearestGroup, paceGroupMembers } from "../lib/paceGroups";
import { fixedRuns, joinedAll } from "../lib/series";
import type { Run, Runner } from "../lib/types";
import { parsePaceGroups, validateRun } from "../lib/validate";

const now = new Date("2026-12-03T12:00:00Z");

const run = (id: string, startsAt: string, over: Partial<Run> = {}): Run => ({
  id,
  title: id,
  type: "easy",
  startsAt,
  meetingPoint: "arco-pace",
  distanceKm: 8,
  paceMin: 330,
  paceMax: 390,
  maxParticipants: 10,
  organizerId: "a",
  participants: ["a"],
  messages: [],
  createdAt: startsAt,
  ...over,
});

const runner = (id: string, easyPace: number): Runner => ({
  id,
  name: id,
  easyPace,
  marathonPace: easyPace - 35,
  neighborhood: "isola",
  createdAt: "2026-01-01T00:00:00Z",
});

const here = (...ids: string[]) => ids.map((runnerId) => ({ runnerId, present: true }));

describe("compagni di corsa", () => {
  it("contano solo le uscite passate in cui c'eravamo entrambi", () => {
    const runs = [
      run("1", "2026-11-20T18:00:00Z", { participants: ["me", "b", "c"], checkins: here("me", "b", "c") }),
      run("2", "2026-11-27T18:00:00Z", { participants: ["me", "b", "c"], checkins: [...here("me", "b"), { runnerId: "c", present: false }] }),
      run("3", "2026-11-28T18:00:00Z", { participants: ["me", "d"], checkins: here("d") }),
      run("4", "2026-12-10T18:00:00Z", { participants: ["me", "c"], checkins: here("me", "c") }),
    ];
    expect(buddiesOf(runs, "me", now)).toEqual([
      { runnerId: "b", together: 2, lastAt: "2026-11-27T18:00:00Z" },
      { runnerId: "c", together: 1, lastAt: "2026-11-20T18:00:00Z" },
    ]);
  });

  it("frase con i nomi", () => {
    expect(namesLine(["Marco"])).toBe("Marco");
    expect(namesLine(["Marco", "Anna"])).toBe("Marco e Anna");
    expect(namesLine(["Marco", "Anna", "Luca"])).toBe("Marco, Anna e Luca");
    expect(namesLine(["Marco", "Anna", "Luca", "Sara"])).toBe("Marco, Anna e altri 2");
  });
});

describe("gruppi di ritmo", () => {
  it("validazione: da 2 a 4, diversi, ordinati; la fascia segue i gruppi", () => {
    expect(parsePaceGroups(undefined)).toBeUndefined();
    expect(parsePaceGroups([])).toBeUndefined();
    expect(parsePaceGroups([390, 330, 360])).toEqual([330, 360, 390]);
    expect(parsePaceGroups([330])).toBeNull();
    expect(parsePaceGroups([330, 330])).toBeNull();
    expect(parsePaceGroups([300, 330, 360, 390, 420])).toBeNull();
    expect(parsePaceGroups([330, "6:00"])).toBeNull();
    const body = {
      title: "Lungo",
      type: "lungo",
      startsAt: "2026-12-10T08:00:00Z",
      meetingPoint: "arco-pace",
      distanceKm: 18,
      paceMin: 400,
      paceMax: 410,
      maxParticipants: 20,
      paceGroups: [360, 300, 330],
    };
    const v = validateRun(body, now);
    expect(v.ok && [v.value.paceMin, v.value.paceMax, v.value.paceGroups]).toEqual([300, 360, [300, 330, 360]]);
    expect(validateRun({ ...body, paceGroups: [300] }, now).ok).toBe(false);
  });

  it("il gruppo più vicino, a pari distanza il più lento", () => {
    expect(nearestGroup([300, 330, 360], 310)).toBe(300);
    expect(nearestGroup([300, 330, 360], 315)).toBe(330);
    expect(nearestGroup([300, 330, 360], 500)).toBe(360);
  });

  it("chi sceglie sta nel suo gruppo, gli altri nel più vicino", () => {
    const r = run("g", "2026-12-10T08:00:00Z", {
      participants: ["a", "b", "c"],
      paceGroups: [330, 360, 390],
      paceChoices: [{ runnerId: "c", pace: 330 }],
    });
    const people = [runner("a", 335), runner("b", 400), runner("c", 395)];
    expect(groupOf(r, people[0])).toEqual({ pace: 330, chosen: false });
    expect(groupOf(r, people[2])).toEqual({ pace: 330, chosen: true });
    expect(paceGroupMembers(r, people)).toEqual([
      { pace: 330, ids: ["a", "c"] },
      { pace: 360, ids: [] },
      { pace: 390, ids: ["b"] },
    ]);
    expect(groupOf(run("x", "2026-12-10T08:00:00Z"), people[0])).toBeNull();
  });
});

describe("uscite fisse", () => {
  it("una per serie, con le date future, dal lunedì alla domenica", () => {
    const runs = [
      // Domenica 6 dicembre e successive.
      run("dom1", "2026-12-06T07:00:00Z", { seriesId: "dom1" }),
      run("dom2", "2026-12-13T07:00:00Z", { seriesId: "dom1", participants: ["a", "me"] }),
      // Martedì 8 dicembre, una già passata.
      run("mar0", "2026-12-01T18:00:00Z", { seriesId: "mar0" }),
      run("mar1", "2026-12-08T18:00:00Z", { seriesId: "mar0", participants: ["a", "me"] }),
      run("sola", "2026-12-09T18:00:00Z"),
    ];
    const list = fixedRuns(runs, now);
    expect(list.map((f) => [f.seriesId, f.next.id, f.upcoming.length, f.weekday])).toEqual([
      ["mar0", "mar1", 1, 2],
      ["dom1", "dom1", 2, 7],
    ]);
    expect(joinedAll(list[0], "me")).toBe(true);
    expect(joinedAll(list[1], "me")).toBe(false);
    expect(joinedAll(list[1], undefined)).toBe(false);
  });
});
