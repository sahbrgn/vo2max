import { describe, expect, it } from "vitest";
import { nextStep } from "../lib/guide";
import type { Run, Runner } from "../lib/types";

const now = new Date("2026-12-03T10:00:00Z");
const me = { id: "u-me", name: "Io", easyPace: 360, marathonPace: 330, neighborhood: "isola", createdAt: "" } as Runner;
const run = (id: string, startsAt: string, extra: Partial<Run> = {}) => ({ id, startsAt, participants: ["u-me"], ...extra }) as Run;

describe("guida dell'omina", () => {
  it("un passo alla volta, nell'ordine", () => {
    expect(nextStep(null, [], now)?.id).toBe("profilo");
    expect(nextStep(me, [], now)?.id).toBe("gara");
    const dreamer = { ...me, dreamId: "stramilano" };
    expect(nextStep(dreamer, [], now)?.id).toBe("uscita");
    expect(nextStep(dreamer, [run("f", "2026-12-05T08:00:00Z")], now)).toBeNull();
  });

  it("chiede il c'ero per l'ultima uscita corsa senza conferma", () => {
    const dreamer = { ...me, dreamId: "stramilano" };
    const step = nextStep(dreamer, [run("a", "2026-11-30T08:00:00Z"), run("b", "2026-12-02T18:00:00Z")], now);
    expect(step).toMatchObject({ id: "cero", href: "/uscite/b" });
    const done = run("b", "2026-12-02T18:00:00Z", { checkins: [{ runnerId: "u-me", present: true }] });
    expect(nextStep(dreamer, [done], now)).toBeNull();
    // Più di una settimana fa: non si chiede più.
    expect(nextStep(dreamer, [run("old", "2026-11-20T08:00:00Z")], now)).toBeNull();
  });
});
