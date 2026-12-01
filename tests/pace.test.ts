import { describe, expect, it } from "vitest";
import { estimatedMinutes, formatDuration, formatPace, formatPaceRange, parsePace } from "../lib/pace";

describe("ritmi", () => {
  it("legge min:sec in vari formati", () => {
    expect(parsePace("5:30")).toBe(330);
    expect(parsePace(" 4.05 ")).toBe(245);
    expect(parsePace("6'00")).toBe(360);
  });

  it("rifiuta valori non validi o non plausibili", () => {
    expect(parsePace("5:75")).toBeNull();
    expect(parsePace("abc")).toBeNull();
    expect(parsePace("1:59")).toBeNull();
    expect(parsePace("15:00")).toBeNull();
  });

  it("formatta e fa il giro completo", () => {
    expect(formatPace(330)).toBe("5:30");
    expect(formatPace(245)).toBe("4:05");
    expect(parsePace(formatPace(333))).toBe(333);
    expect(formatPaceRange(320, 340)).toBe("5:20–5:40/km");
    expect(formatPaceRange(300, 300)).toBe("5:00/km");
  });

  it("stima la durata", () => {
    expect(estimatedMinutes(28, 320, 340)).toBe(154);
    expect(formatDuration(154)).toBe("2h34");
    expect(formatDuration(45)).toBe("45 min");
  });
});
