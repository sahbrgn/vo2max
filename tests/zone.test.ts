import { describe, expect, it } from "vitest";
import { distanceKm } from "../lib/geo";
import { filterRuns } from "../lib/match";
import { MEETING_POINTS, NEIGHBORHOODS, getNeighborhood, meetingPointDetail, meetingPointPlace, zonesOf } from "../lib/milano";
import { buildSeed } from "../lib/seed";
import { validateRunner } from "../lib/validate";

const DUOMO = { lat: 45.4642, lng: 9.19 };
const zone = (id: string) => {
  const z = getNeighborhood(id);
  if (!z) throw new Error(`zona mancante: ${id}`);
  return z;
};
/** Direzione dal Duomo in gradi (0 = nord, 90 = est). */
const bearing = (to: { lat: number; lng: number }) => {
  const r = Math.PI / 180;
  const y = Math.sin((to.lng - DUOMO.lng) * r) * Math.cos(to.lat * r);
  const x =
    Math.cos(DUOMO.lat * r) * Math.sin(to.lat * r) -
    Math.sin(DUOMO.lat * r) * Math.cos(to.lat * r) * Math.cos((to.lng - DUOMO.lng) * r);
  return ((Math.atan2(y, x) / r) + 360) % 360;
};

const RICHIESTI = [
  "Bresso", "Sesto San Giovanni", "Cinisello Balsamo", "Cusano Milanino", "Cormano", "Monza", "Cologno Monzese",
  "Segrate", "San Donato Milanese", "Rozzano", "Assago", "Corsico", "Buccinasco", "Rho", "Pero", "Settimo Milanese",
  "Novate Milanese", "Bollate", "Paderno Dugnano", "Peschiera Borromeo", "Pioltello", "Opera",
  "San Giuliano Milanese", "Cernusco sul Naviglio", "Arese", "Garbagnate Milanese",
];

describe("zone: quartieri e comuni vicini", () => {
  it("contiene tutti i comuni richiesti, separati dai quartieri", () => {
    expect(zonesOf("comune").map((z) => z.name).sort()).toEqual([...RICHIESTI].sort());
    expect(zonesOf("quartiere")).toHaveLength(15);
    expect(new Set(NEIGHBORHOODS.map((z) => z.id)).size).toBe(NEIGHBORHOODS.length);
  });

  it("i comuni sono fuori dal centro di Milano ma entro 20 km dal Duomo", () => {
    for (const c of zonesOf("comune")) {
      const d = distanceKm(DUOMO, c);
      expect(d, c.name).toBeGreaterThan(5);
      expect(d, c.name).toBeLessThan(20);
    }
  });

  // Distanze e direzioni note, con margine: un errore di battitura nelle coordinate le farebbe saltare.
  it.each([
    ["monza", 13, 16, 15, 45],
    ["sesto-san-giovanni", 7, 9, 15, 45],
    ["rho", 13, 15, 285, 310],
    ["rozzano", 9, 10.5, 195, 215],
    ["san-donato-milanese", 7, 8.5, 125, 145],
    ["segrate", 7, 9, 65, 90],
    ["corsico", 6, 7.5, 230, 250],
    ["cernusco-sul-naviglio", 12, 13.5, 55, 75],
    ["garbagnate-milanese", 14, 16, 310, 330],
    ["opera", 9, 10.5, 165, 185],
  ])("%s: distanza e direzione dal Duomo", (id, dMin, dMax, bMin, bMax) => {
    const z = zone(id);
    const d = distanceKm(DUOMO, z);
    expect(d).toBeGreaterThan(dMin);
    expect(d).toBeLessThan(dMax);
    const b = bearing(z);
    expect(b).toBeGreaterThan(bMin);
    expect(b).toBeLessThan(bMax);
  });

  it.each([
    ["bresso", "cusano-milanino", 3],
    ["sesto-san-giovanni", "cinisello-balsamo", 3.5],
    ["corsico", "buccinasco", 2],
    ["rho", "pero", 4.5],
    ["san-donato-milanese", "san-giuliano-milanese", 3.5],
    ["arese", "garbagnate-milanese", 3],
    ["pioltello", "cernusco-sul-naviglio", 3.5],
    ["novate-milanese", "bollate", 2.5],
  ])("%s e %s sono confinanti", (a, b, maxKm) => {
    expect(distanceKm(zone(a), zone(b))).toBeLessThan(maxKm);
  });

  it("un profilo con un comune vicino è valido", () => {
    expect(validateRunner({ name: "Anna", easyPace: 360, marathonPace: 330, neighborhood: "monza" }).ok).toBe(true);
  });
});

describe("ritrovi e filtro per zona", () => {
  it("ogni ritrovo ha un comune; quelli fuori Milano lo mostrano", () => {
    for (const mp of MEETING_POINTS) expect(mp.city, mp.id).toBeTruthy();
    const idroscalo = MEETING_POINTS.find((m) => m.id === "idroscalo")!;
    expect(meetingPointPlace(idroscalo)).toBe("Idroscalo · Segrate");
    expect(meetingPointPlace(MEETING_POINTS.find((m) => m.id === "darsena")!)).toBe("Navigli");
    const byId = (id: string) => MEETING_POINTS.find((m) => m.id === id)!;
    expect(meetingPointDetail(byId("parco-nord"))).toBe("");
    expect(meetingPointDetail(byId("idroscalo"))).toBe("Segrate");
    expect(meetingPointDetail(byId("parco-monza"))).toBe("");
    expect(meetingPointDetail(byId("darsena"))).toBe("Navigli");
    const monza = byId("parco-monza");
    expect(distanceKm(monza, zone("monza"))).toBeLessThan(2);
  });

  it("filtra le uscite in Milano o nei comuni vicini", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const runs = buildSeed(now).runs.filter((r) => new Date(r.startsAt) > now);
    const milano = filterRuns(runs, { now, area: "milano", includeFull: true });
    const fuori = filterRuns(runs, { now, area: "hinterland", includeFull: true });
    expect(milano.length + fuori.length).toBe(runs.length);
    expect([...new Set(fuori.map((r) => r.meetingPoint))].sort()).toEqual(["idroscalo", "parco-monza", "parco-nord"]);
  });
});

describe("gruppi di zona", () => {
  it("uscite della zona: vicine al centro della zona, in ordine di data", async () => {
    const { zoneRuns } = await import("../lib/groups");
    const now = new Date("2026-12-01T10:00:00Z");
    const runs = buildSeed(now).runs;
    const navigli = zoneRuns(getNeighborhood("navigli")!, runs, now);
    expect(navigli.map((r) => r.meetingPoint)).toContain("darsena");
    expect(navigli.every((r) => r.meetingPoint !== "idroscalo")).toBe(true);
    const monza = zoneRuns(getNeighborhood("monza")!, runs, now);
    expect(monza.map((r) => r.meetingPoint)).toEqual(["parco-monza"]);
  });

  it("valida la foto profilo", async () => {
    const { validAvatar, parseAvatar } = await import("../lib/groups");
    expect(validAvatar("data:image/jpeg;base64,/9j/AAAA")).toBe(true);
    expect(validAvatar("data:image/svg+xml;base64,AAAA")).toBe(false);
    expect(validAvatar("javascript:alert(1)")).toBe(false);
    expect(validAvatar("data:image/png;base64," + "A".repeat(300_000))).toBe(false);
    expect(parseAvatar("data:image/png;base64,AAAA").type).toBe("image/png");
  });
});
