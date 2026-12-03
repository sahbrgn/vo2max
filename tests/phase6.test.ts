import { describe, expect, it } from "vitest";
import { badgeValues, buildBadges } from "../lib/badges";
import { followupMessage, followupWindow } from "../lib/notify";
import type { Run } from "../lib/types";

const run = (startsAt: string, over: Partial<Run> = {}): Run =>
  ({
    id: startsAt,
    title: "Uscita",
    type: "easy",
    startsAt,
    meetingPoint: "arco-pace",
    distanceKm: 10,
    paceMin: 330,
    paceMax: 360,
    maxParticipants: 10,
    organizerId: "o",
    participants: ["me", "o"],
    messages: [],
    createdAt: startsAt,
    checkins: [
      { runnerId: "me", present: true },
      { runnerId: "o", present: true },
    ],
    ...over,
  }) as Run;

describe("badge", () => {
  // Quattro martedì di fila alle 19, poi una mattina presto, una sera tardi, una a cui non c'ero.
  const runs = [
    run("2026-11-03T18:00:00Z"),
    run("2026-11-10T18:00:00Z", { meetingPoint: "darsena", sweeperId: "me" }),
    run("2026-11-17T18:00:00Z", { organizerId: "me", cheers: [{ from: "me", to: "o" }] }),
    run("2026-11-24T18:00:00Z", { meetingPoint: "monte-stella" }),
    run("2026-11-26T05:45:00Z"), // 6:45 a Milano
    run("2026-11-27T19:30:00Z"), // 20:30 a Milano
    run("2026-11-28T09:00:00Z", { checkins: [{ runnerId: "me", present: false }] }),
  ];

  it("conta solo le uscite confermate", () => {
    const v = badgeValues({ runnerId: "me", pastRuns: runs, cheersReceived: 12, invited: 1 });
    expect(v).toMatchObject({ uscite: 6, km: 60, costanza: 4, organizza: 1, chiudifila: 1, mattino: 1, sera: 1, esploratore: 3, applausi: 12, generoso: 1, ambasciatore: 1 });
  });

  it("livello raggiunto e prossimo traguardo, prima gli ottenuti", () => {
    const list = buildBadges({ runnerId: "me", pastRuns: runs, cheersReceived: 12, invited: 1 });
    const get = (id: string) => list.find((b) => b.id === id)!;
    expect(get("uscite")).toMatchObject({ label: "5 uscite", level: 5, next: 10, earned: true });
    expect(get("km")).toMatchObject({ label: "50 km insieme", next: 100 });
    expect(get("costanza")).toMatchObject({ label: "4 settimane di fila", earned: true });
    expect(get("mattino")).toMatchObject({ label: "Mattiniero", earned: false, value: 1, next: 3 });
    expect(get("ambasciatore")).toMatchObject({ label: "Ambasciatore", earned: true });
    const firstLocked = list.findIndex((b) => !b.earned);
    expect(list.slice(firstLocked).every((b) => !b.earned)).toBe(true);
  });

  it("senza uscite nessun badge, con il primo traguardo da raggiungere", () => {
    const list = buildBadges({ runnerId: "me", pastRuns: [], cheersReceived: 0, invited: 0 });
    expect(list.every((b) => !b.earned)).toBe(true);
    expect(list.find((b) => b.id === "uscite")).toMatchObject({ label: "Prima uscita", next: 1 });
  });
});

describe("promemoria dopo la corsa", () => {
  it("uscite partite da 48 a 3 ore fa", () => {
    const now = new Date("2026-12-03T08:00:00Z");
    const w = followupWindow(now);
    expect(w.from.toISOString()).toBe("2026-12-01T08:00:00.000Z");
    expect(w.to.toISOString()).toBe("2026-12-03T05:00:00.000Z");
  });

  it("porta alla pagina dell'uscita", () => {
    const m = followupMessage(run("2026-12-02T18:00:00Z", { id: "r9", title: "Easy serale" }));
    expect(m).toMatchObject({ title: "Com'è andata?", url: "/uscite/r9", tag: "followup-r9" });
    expect(m.body).toContain("Easy serale");
  });
});
