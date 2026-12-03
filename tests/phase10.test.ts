import { describe, expect, it } from "vitest";
import { eventIcs, formatTarget, parseTarget, upcomingEvents, validateEvent } from "../lib/events";
import { cardActive, EXAMPLE_SHOPS, shopsToShow, SHOPS } from "../lib/shops";
import type { ClubEvent } from "../lib/types";

const now = new Date("2026-12-03T10:00:00Z");
const base = { kind: "social", title: "Aperitivo", startsAt: "2026-12-18T18:30:00Z", place: "Darsena" };

describe("eventi del club", () => {
  it("valida tipo, titolo, data e luogo", () => {
    expect(validateEvent(base, now)).toMatchObject({ ok: true, value: { kind: "social", title: "Aperitivo", place: "Darsena" } });
    expect(validateEvent({ ...base, kind: "festa" }, now).ok).toBe(false);
    expect(validateEvent({ ...base, title: "Ap" }, now).ok).toBe(false);
    expect(validateEvent({ ...base, place: "  " }, now).ok).toBe(false);
    expect(validateEvent({ ...base, startsAt: "ieri" }, now).ok).toBe(false);
    expect(validateEvent({ ...base, startsAt: "2026-12-01T10:00:00Z" }, now).ok).toBe(false);
    expect(validateEvent({ ...base, startsAt: "2028-12-01T10:00:00Z" }, now).ok).toBe(false);
  });

  it("una gara insieme vuole una gara del catalogo", () => {
    expect(validateEvent({ ...base, kind: "gara" }, now).ok).toBe(false);
    expect(validateEvent({ ...base, kind: "gara", raceId: "non-esiste" }, now).ok).toBe(false);
    const ok = validateEvent({ ...base, kind: "gara", raceId: "stramilano" }, now);
    expect(ok.ok && ok.value.raceId).toBe("stramilano");
    // Su un evento non di gara la gara si ignora.
    const social = validateEvent({ ...base, raceId: "stramilano" }, now);
    expect(social.ok && social.value.raceId).toBeUndefined();
  });

  it("prossimi eventi, dal più vicino; restano visibili 3 ore dopo l'inizio", () => {
    const ev = (id: string, startsAt: string) => ({ id, startsAt }) as ClubEvent;
    const list = upcomingEvents([ev("b", "2026-12-20T10:00:00Z"), ev("old", "2026-12-03T06:00:00Z"), ev("a", "2026-12-03T08:00:00Z")], now);
    expect(list.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("calendario .ics", () => {
    const ics = eventIcs({ id: "e1", kind: "social", title: "Brindisi, poi corsa", startsAt: "2026-12-18T18:30:00Z", place: "Darsena", organizerId: "u", goers: [], createdAt: "" });
    expect(ics).toContain("DTSTART:20261218T183000Z");
    expect(ics).toContain("SUMMARY:Brindisi\\, poi corsa");
  });
});

describe("tempo obiettivo", () => {
  it("legge h:mm, mm:ss e h:mm:ss", () => {
    expect(parseTarget("1:45")).toBe(6300);
    expect(parseTarget("45:30")).toBe(2730);
    expect(parseTarget("3:29:00")).toBe(12540);
    expect(parseTarget("")).toBeUndefined();
    expect(parseTarget(undefined)).toBeUndefined();
    expect(parseTarget("abc")).toBeNull();
    expect(parseTarget("45")).toBeNull();
    expect(parseTarget("1:75")).toBeNull();
    expect(parseTarget("5:00")).toBe(18000);
    expect(parseTarget("9:00")).toBeNull();
    expect(parseTarget("09:30")).toBeNull(); // 9 ore e mezza
    expect(parseTarget("12:00")).toBe(720);
  });

  it("si scrive come lo legge", () => {
    expect(formatTarget(6300)).toBe("1:45:00");
    expect(formatTarget(2730)).toBe("45:30");
    expect(parseTarget(formatTarget(12540))).toBe(12540);
  });
});

describe("tessera e sconti", () => {
  it("la tessera vale 60 giorni dall'ultima uscita con il club", () => {
    expect(cardActive(undefined, now)).toBe(false);
    expect(cardActive("2026-11-01T08:00:00Z", now)).toBe(true);
    expect(cardActive("2026-10-01T08:00:00Z", now)).toBe(false);
  });

  it("niente negozi inventati fuori dalla demo", () => {
    expect(SHOPS.every((s) => !s.example)).toBe(true);
    expect(EXAMPLE_SHOPS.every((s) => s.example && s.name.includes("(esempio)"))).toBe(true);
    if (SHOPS.length === 0) {
      expect(shopsToShow(false)).toEqual([]);
      expect(shopsToShow(true)).toBe(EXAMPLE_SHOPS);
    }
  });
});
