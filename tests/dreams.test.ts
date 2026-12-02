import { describe, expect, it } from "vitest";
import { DREAMS, countdown, dreamLabel, dreamMates, getDream, preparing, prepRuns, raceCountdown, raceWhen, sameDream, similarPace, upcomingRaces } from "../lib/dreams";
import { buildSeed } from "../lib/seed";
import type { Runner } from "../lib/types";
import { validateRun, validateRunner } from "../lib/validate";

const NOW = new Date("2026-12-01T10:00:00Z");
const base = (over: Partial<Runner>): Runner => ({
  id: "x", name: "X", easyPace: 340, marathonPace: 300, neighborhood: "navigli", createdAt: "2026-01-01T00:00:00Z", ...over,
});

describe("il sogno comune", () => {
  it("catalogo coerente: id unici, gare con data futura e sito ufficiale", () => {
    expect(new Set(DREAMS.map((d) => d.id)).size).toBe(DREAMS.length);
    for (const d of DREAMS.filter((x) => x.kind === "gara")) expect(d.site).toMatch(/^https:\/\//);
    // Date ufficiali verificate il 2 dicembre 2026.
    expect(getDream("milano-marathon")).toMatchObject({ date: "2027-04-04", confirmed: true });
    expect(getDream("stramilano")).toMatchObject({ date: "2027-03-21", confirmed: true });
    expect(getDream("milano21")).toMatchObject({ date: "2027-11-28", confirmed: true });
    expect(getDream("deejay-ten")?.confirmed).toBe(false);
    expect(raceWhen(getDream("deejay-ten")!)).toBe("ottobre 2027 · data da confermare");
    expect(raceWhen(getDream("monza21")!)).toBe("inizio ottobre 2027 · data da confermare");
    expect(getDream("run-for-life")).toMatchObject({ date: "2027-03-07", confirmed: true, city: "Monza" });
    for (const d of DREAMS.filter((x) => x.kind === "gara")) {
      expect(d.sources?.length).toBeGreaterThan(0);
      expect(d.distances?.[0]).toBe(d.distanceKm);
    }
    expect(raceCountdown(getDream("deejay-ten")!, NOW)).toBeUndefined();
    expect(raceWhen(getDream("milano-marathon")!)).toBe("4 aprile 2027");
    expect(raceCountdown(getDream("milano-marathon")!, NOW)).toBe("tra 18 settimane");
    for (const d of DREAMS.filter((x) => x.kind === "gara")) expect(d.date! > "2026-12-01").toBe(true);
    expect(upcomingRaces(NOW).map((d) => d.id)).toEqual(["run-for-life", "stramilano", "milano-marathon", "10kappa-monza", "monza21", "deejay-ten", "milano21"]);
  });

  it("stesso sogno: dal catalogo o con lo stesso testo scritto a mano", () => {
    expect(sameDream({ dreamId: "milano-marathon" }, { dreamId: "milano-marathon" })).toBe(true);
    expect(sameDream({ dreamId: "milano-marathon" }, { dreamId: "stramilano" })).toBe(false);
    expect(sameDream({ goalRace: "Berlin Marathon 2027" }, { goalRace: "berlin  marathon 2027!" })).toBe(true);
    expect(sameDream({ goalRace: "Berlino" }, { dreamId: "milano-marathon", goalRace: "Berlino" })).toBe(false);
    expect(sameDream({}, {})).toBe(false);
    expect(dreamLabel({ dreamId: "goal-10k" })).toBe("I miei primi 10 km");
    expect(dreamLabel({ goalRace: "Valencia" })).toBe("Valencia");
  });

  it("compagni di sogno ordinati per ritmo simile", () => {
    const me = base({ id: "me", easyPace: 340, dreamId: "milano-marathon" });
    const all = [
      me,
      base({ id: "a", name: "A", easyPace: 400, dreamId: "milano-marathon" }),
      base({ id: "b", name: "B", easyPace: 335, dreamId: "milano-marathon" }),
      base({ id: "c", name: "C", easyPace: 340, dreamId: "stramilano" }),
    ];
    const mates = dreamMates(me, all);
    expect(mates.map((r) => r.id)).toEqual(["b", "a"]);
    expect(similarPace(me, mates[0])).toBe(true);
    expect(similarPace(me, mates[1])).toBe(false);
  });

  it("dati di esempio: chi si prepara e uscite di preparazione", () => {
    const db = buildSeed(NOW);
    expect(preparing("milano-marathon", db.runners).length).toBe(5);
    const prep = prepRuns("milano-marathon", db.runs, NOW);
    expect(prep.length).toBe(4);
    expect(prep.every((r) => r.forRace === "milano-marathon")).toBe(true);
    expect(prepRuns("stramilano", db.runs, NOW).map((r) => r.meetingPoint)).toEqual(["parco-monza"]);
  });

  it("conto alla rovescia", () => {
    expect(countdown("2026-12-01", NOW)).toBe("oggi");
    expect(countdown("2026-12-02", NOW)).toBe("domani");
    expect(countdown("2026-12-11", NOW)).toBe("tra 10 giorni");
    expect(countdown("2027-04-11", NOW)).toBe("tra 19 settimane");
    expect(countdown("2026-11-01", NOW)).toBe("conclusa");
  });

  it("validazione: sogno dal catalogo o a mano, uscite di preparazione", () => {
    const ok = validateRunner({ name: "Anna", easyPace: 360, marathonPace: 330, neighborhood: "monza", dreamId: "milano-marathon", goalRace: "ignorato" });
    expect(ok.ok && ok.value).toMatchObject({ dreamId: "milano-marathon", goalRace: "Milano Marathon" });
    const free = validateRunner({ name: "Anna", easyPace: 360, marathonPace: 330, neighborhood: "monza", goalRace: "Berlino 2027" });
    expect(free.ok && free.value).toMatchObject({ dreamId: undefined, goalRace: "Berlino 2027" });
    expect(validateRunner({ name: "Anna", easyPace: 360, marathonPace: 330, neighborhood: "monza", dreamId: "inventato" }).ok).toBe(false);
    const run = { title: "Lungo", type: "lungo", startsAt: "2026-12-06T07:00:00Z", meetingPoint: "darsena", distanceKm: 20, paceMin: 320, paceMax: 340, maxParticipants: 8 };
    const v = validateRun({ ...run, forRace: "milano-marathon" }, NOW);
    expect(v.ok && v.value.forRace).toBe("milano-marathon");
    expect(validateRun({ ...run, forRace: "boh" }, NOW).ok).toBe(false);
    expect(getDream("goal-half")?.distanceKm).toBe(21.1);
  });
});

describe("pagina Gare: filtri, preparazione, calendario", () => {
  it("filtra per distanza offerta", async () => {
    const { offers, distanceKind } = await import("../lib/dreams");
    expect(distanceKind(42.2)).toBe("maratona");
    expect(distanceKind(21.1)).toBe("mezza");
    expect(offers(getDream("stramilano")!, "5")).toBe(true);
    expect(offers(getDream("milano-marathon")!, "10")).toBe(false);
  });

  it("consiglio sulla preparazione", async () => {
    const { prepAdvice } = await import("../lib/dreams");
    expect(prepAdvice(getDream("milano-marathon")!, NOW)).toMatch(/16-20 settimane: è il momento giusto/);
    expect(prepAdvice(getDream("milano21")!, NOW)).toMatch(/hai tutto il tempo/);
    expect(prepAdvice(getDream("goal-10k")!, NOW)).toBeUndefined();
  });

  it("evento da calendario solo per le date confermate", async () => {
    const { raceIcs } = await import("../lib/dreams");
    const ics = raceIcs(getDream("milano-marathon")!)!;
    expect(ics).toContain("DTSTART;VALUE=DATE:20270404");
    expect(ics).toContain("DTEND;VALUE=DATE:20270405");
    expect(ics).toContain("SUMMARY:Milano Marathon");
    expect(raceIcs(getDream("deejay-ten")!)).toBeUndefined();
  });
});
