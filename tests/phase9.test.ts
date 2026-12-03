import { describe, expect, it } from "vitest";
import { publicRun } from "../lib/privacy";
import { homeWindowOpen, isEveningRun, isVerified } from "../lib/safehome";
import type { Run } from "../lib/types";

const at = (iso: string) => ({ startsAt: iso });

describe("sono a casa", () => {
  it("uscite serali o col buio", () => {
    expect(isEveningRun(at("2026-06-10T17:00:00Z"))).toBe(true); // 19:00 d'estate
    expect(isEveningRun(at("2026-06-10T14:30:00Z"))).toBe(false); // 16:30 d'estate
    expect(isEveningRun(at("2026-12-10T15:45:00Z"))).toBe(true); // 16:45 d'inverno
    expect(isEveningRun(at("2026-12-10T05:30:00Z"))).toBe(true); // 6:30, ancora buio
    expect(isEveningRun(at("2026-12-10T07:00:00Z"))).toBe(false); // 8:00
  });

  it("si segnala dalla partenza fino al giorno dopo", () => {
    const run = at("2026-12-02T18:00:00Z");
    expect(homeWindowOpen(run, new Date("2026-12-02T17:59:00Z"))).toBe(false);
    expect(homeWindowOpen(run, new Date("2026-12-02T20:00:00Z"))).toBe(true);
    expect(homeWindowOpen(run, new Date("2026-12-03T17:59:00Z"))).toBe(true);
    expect(homeWindowOpen(run, new Date("2026-12-03T18:01:00Z"))).toBe(false);
  });

  it("chi è a casa lo vedono solo gli iscritti", () => {
    const run = { id: "r", participants: ["a", "b"], homeSafe: ["a"], messages: [] } as unknown as Run;
    expect(publicRun(run, "b").homeSafe).toEqual(["a"]);
    expect(publicRun(run, "c").homeSafe).toBeUndefined();
    expect(publicRun(run, null).homeSafe).toBeUndefined();
  });
});

describe("profilo verificato", () => {
  it("servono 2 runner che garantiscono", () => {
    expect(isVerified({ vouches: 2 })).toBe(true);
    expect(isVerified({ vouches: 1 })).toBe(false);
    expect(isVerified({})).toBe(false);
    expect(isVerified(null)).toBe(false);
  });
});
