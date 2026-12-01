import { describe, expect, it } from "vitest";
import { fromRome, fromRomeInputValue, romeDayAt, romeParts, toRomeInputValue } from "../lib/time";

describe("orari di Milano", () => {
  it("gestisce ora solare e ora legale", () => {
    // Inverno: UTC+1
    expect(fromRome(2026, 12, 6, 8, 0).toISOString()).toBe("2026-12-06T07:00:00.000Z");
    // Estate: UTC+2
    expect(fromRome(2027, 7, 4, 8, 0).toISOString()).toBe("2027-07-04T06:00:00.000Z");
  });

  it("calcola il giorno della settimana a Milano, non in UTC", () => {
    // 23:30 UTC di sabato è già domenica a Milano.
    expect(romeParts(new Date("2026-12-05T23:30:00Z")).weekday).toBe(0);
  });

  it("romeDayAt somma i giorni sul calendario di Milano", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const d = romeDayAt(now, 5, 8, 30);
    expect(romeParts(d)).toMatchObject({ day: 6, hour: 8, minute: 30, weekday: 0 });
  });

  it("converte il valore del campo datetime-local", () => {
    const d = fromRomeInputValue("2026-12-06T08:00")!;
    expect(d.toISOString()).toBe("2026-12-06T07:00:00.000Z");
    expect(toRomeInputValue(d)).toBe("2026-12-06T08:00");
    expect(fromRomeInputValue("ieri")).toBeNull();
  });
});
