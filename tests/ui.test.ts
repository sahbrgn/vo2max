import { describe, expect, it } from "vitest";
import { filterRuns } from "../lib/match";
import { buildSeed } from "../lib/seed";
import type { Run } from "../lib/types";
import { combineFilters, countAdvanced, endTime, groupRunsByDay, initials, quickFilterToFilters, suggestTitle } from "../lib/ui";

const NOW = new Date("2026-12-01T10:00:00Z"); // martedì 1 dicembre, 11:00 a Milano
const at = (iso: string) => ({ id: iso, startsAt: iso }) as Run;

describe("raggruppamento per giorno", () => {
  it("usa Oggi, Domani e il nome del giorno, nel fuso di Milano", () => {
    const groups = groupRunsByDay(
      [
        at("2026-12-01T18:00:00Z"), // oggi 19:00
        at("2026-12-01T23:30:00Z"), // mercoledì 00:30 a Milano → domani
        at("2026-12-02T17:00:00Z"), // domani
        at("2026-12-05T07:00:00Z"), // sabato
      ],
      NOW,
    );
    expect(groups.map((g) => [g.label, g.sub, g.runs.length])).toEqual([
      ["Oggi", "martedì 1 dicembre", 1],
      ["Domani", "mercoledì 2 dicembre", 2],
      ["Sabato", "5 dicembre", 1],
    ]);
  });
});

describe("dettagli della scheda", () => {
  it("calcola l'orario di rientro con il ritmo medio", () => {
    // 28 km a 5:30/km di media = 154 minuti → 08:00 + 2h34
    expect(endTime({ startsAt: "2026-12-06T07:00:00Z", distanceKm: 28, paceMin: 320, paceMax: 340 })).toBe("10:34");
  });

  it("propone un titolo dal tipo, dai km e dal ritrovo", () => {
    expect(suggestTitle("lungo", 24, "darsena")).toBe("Lungo 24 km – Darsena");
    expect(suggestTitle("easy", 7.5, "idroscalo")).toBe("Corsa facile 7,5 km – Idroscalo");
    expect(suggestTitle("medio", 12, "inesistente")).toBe("Medio 12 km");
  });

  it("ricava le iniziali per gli avatar", () => {
    expect(initials("Giulia R.")).toBe("GR");
    expect(initials("Marco")).toBe("M");
  });
});

describe("filtri rapidi e pannello", () => {
  it("traduce i filtri rapidi", () => {
    expect(quickFilterToFilters("tutte")).toEqual({});
    expect(quickFilterToFilters("perme")).toEqual({ onlyCompatible: true });
    expect(quickFilterToFilters("weekend")).toEqual({ weekdays: [6, 0] });
    expect(quickFilterToFilters("vicino")).toEqual({ maxDistanceFromHome: 5 });
  });

  it("il pannello prevale sul filtro rapido e ignora i campi vuoti", () => {
    expect(combineFilters("weekend", { types: ["lungo"], weekdays: [] })).toEqual({ weekdays: [6, 0], types: ["lungo"], includeFull: true });
    expect(combineFilters("vicino", { maxDistanceFromHome: 15 })).toEqual({ maxDistanceFromHome: 15, includeFull: true });
    expect(countAdvanced({ types: ["easy"], area: "milano", hideFull: true })).toBe(3);
    expect(countAdvanced({ types: [] })).toBe(0);
  });

  it("il filtro Weekend mostra solo sabato e domenica", () => {
    const runs = buildSeed(NOW).runs;
    const weekend = filterRuns(runs, { ...combineFilters("weekend", {}), now: NOW, includeFull: true });
    expect(weekend.length).toBeGreaterThan(0);
    for (const r of weekend) expect([0, 6]).toContain(new Date(r.startsAt).getUTCDay());
  });
});
