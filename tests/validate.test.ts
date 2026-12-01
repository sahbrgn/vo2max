import { describe, expect, it } from "vitest";
import { validateRun, validateRunner } from "../lib/validate";

const NOW = new Date("2026-12-01T10:00:00Z");
const goodRun = {
  title: "Lungo domenicale",
  type: "lungo",
  startsAt: "2026-12-06T07:00:00Z",
  meetingPoint: "darsena",
  distanceKm: 25,
  paceMin: 320,
  paceMax: 340,
  maxParticipants: 10,
};

describe("validazione", () => {
  it("accetta un profilo valido", () => {
    const v = validateRunner({ name: "Giulia", easyPace: 340, marathonPace: 300, neighborhood: "isola" });
    expect(v.ok).toBe(true);
  });

  it("rifiuta un ritmo maratona più lento di quello facile", () => {
    const v = validateRunner({ name: "Giulia", easyPace: 300, marathonPace: 340, neighborhood: "isola" });
    expect(v.ok).toBe(false);
  });

  it("rifiuta un quartiere sconosciuto", () => {
    const v = validateRunner({ name: "Giulia", easyPace: 340, marathonPace: 300, neighborhood: "roma" });
    expect(v.ok).toBe(false);
  });

  it("accetta un'uscita valida", () => {
    expect(validateRun(goodRun, NOW).ok).toBe(true);
  });

  it("rifiuta uscite nel passato, fasce invertite o ritrovi sconosciuti", () => {
    expect(validateRun({ ...goodRun, startsAt: "2026-11-01T07:00:00Z" }, NOW).ok).toBe(false);
    expect(validateRun({ ...goodRun, paceMin: 350, paceMax: 320 }, NOW).ok).toBe(false);
    expect(validateRun({ ...goodRun, meetingPoint: "colosseo" }, NOW).ok).toBe(false);
    expect(validateRun({ ...goodRun, maxParticipants: 1 }, NOW).ok).toBe(false);
  });
});
