import { describe, expect, it } from "vitest";
import { buildChallenge, monthRange } from "../lib/challenge";
import { publicRun } from "../lib/privacy";
import { buildSeed } from "../lib/seed";
import type { Run } from "../lib/types";

const NOW = new Date("2026-12-15T12:00:00Z");

describe("sfida del mese", () => {
  it("il mese è quello di Milano", () => {
    const { from, to } = monthRange(new Date("2026-12-31T23:30:00Z")); // già 1 gennaio a Milano
    expect(from.toISOString()).toBe("2026-12-31T23:00:00.000Z");
    expect(to.toISOString()).toBe("2027-01-31T23:00:00.000Z");
  });

  it("somma i km di chi ha confermato \"c'ero\" e li dà alla sua zona", () => {
    const db = buildSeed(NOW);
    const c = buildChallenge(db.runs, db.runners, "u-giulia", NOW);
    // 8 km × 4 + 21 km × 4 + 10 km × 2: Paolo non ha confermato, Anna non c'era, le uscite future non contano.
    expect(c.km).toBe(136);
    expect(c.runs).toBe(3);
    expect(c.runners).toBe(8);
    expect(c.month).toBe("dicembre");
    expect(c.mine).toMatchObject({ km: 29, runs: 2, zoneId: "isola" });
    // Prima la zona con più km: San Siro (Federico: 8 + 10) e Isola (Giulia: 29).
    expect(c.zones[0]).toMatchObject({ zoneId: "isola", km: 29, runners: 1 });
    expect(c.zones.reduce((s, z) => s + z.km, 0)).toBe(136);
    expect(c.mine!.rank).toBe(1);
    expect(c.daysLeft).toBe(17);
  });

  it("le uscite del mese prima non contano", () => {
    const db = buildSeed(new Date("2026-12-02T12:00:00Z"));
    const c = buildChallenge(db.runs, db.runners, undefined, new Date("2026-12-02T12:00:00Z"));
    // Solo quella di ieri (1 dicembre); le altre sono di novembre.
    expect(c.runs).toBe(1);
    expect(c.km).toBe(32);
    expect(c.mine).toBeUndefined();
  });
});

describe("foto: le vede solo chi c'era", () => {
  const run = {
    id: "r1",
    participants: ["a", "b"],
    photos: [{ id: "p1", authorId: "a", at: "2026-12-01T10:00:00Z" }],
    cheers: [{ from: "a", to: "b" }],
  } as unknown as Run;

  it("chi c'era vede le foto", () => {
    expect(publicRun(run, "b").photos).toHaveLength(1);
  });

  it("gli altri vedono solo quante sono, e gli applausi", () => {
    const seen = publicRun(run, "x");
    expect(seen.photos).toBeUndefined();
    expect(seen.photoCount).toBe(1);
    expect(seen.cheers).toHaveLength(1);
    expect(publicRun(run, null).photos).toBeUndefined();
  });
});
