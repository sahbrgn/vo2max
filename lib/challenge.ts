import { presentIds } from "./activity";
import { getNeighborhood } from "./milano";
import { fromRome, romeParts } from "./time";
import type { Run, Runner } from "./types";

/** Obiettivo della sfida del mese: km corsi insieme da tutta la community. */
export const MONTH_GOAL_KM = 1000;

export interface ZoneScore {
  zoneId: string;
  name: string;
  km: number;
  runners: number;
}

export interface Challenge {
  /** "dicembre 2026" */
  label: string;
  /** Nome del mese da solo: "dicembre". */
  month: string;
  goalKm: number;
  /** Km corsi insieme: ogni iscritto che ha confermato "c'ero" conta per i km dell'uscita. */
  km: number;
  runs: number;
  /** Persone diverse che hanno corso almeno un'uscita. */
  runners: number;
  /** Zone in classifica, dalla prima. I km di ognuno vanno alla sua zona. */
  zones: ZoneScore[];
  /** I miei km del mese e la mia zona, se ho un profilo. */
  mine?: { km: number; runs: number; zoneId: string; rank: number | null };
  daysLeft: number;
}

/** Inizio e fine (esclusa) del mese di Milano che contiene `now`. */
export function monthRange(now = new Date()): { from: Date; to: Date } {
  const p = romeParts(now);
  return { from: fromRome(p.year, p.month, 1, 0, 0), to: fromRome(p.year, p.month + 1, 1, 0, 0) };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Calcola la sfida dalle uscite già partite nel mese. Contano solo i "c'ero" confermati. */
export function buildChallenge(runs: Run[], runners: Runner[], meId?: string, now = new Date(), goalKm = MONTH_GOAL_KM): Challenge {
  const { from, to } = monthRange(now);
  const byId = new Map(runners.map((r) => [r.id, r]));
  const done = runs.filter((r) => {
    const t = new Date(r.startsAt);
    return t >= from && t < to && t <= now && presentIds(r).size > 0;
  });

  let km = 0;
  const people = new Set<string>();
  const zones = new Map<string, { km: number; runners: Set<string> }>();
  const mine = { km: 0, runs: 0 };
  for (const run of done) {
    for (const pid of presentIds(run)) {
      const runner = byId.get(pid);
      if (!runner) continue;
      km += run.distanceKm;
      people.add(pid);
      const z = zones.get(runner.neighborhood) ?? { km: 0, runners: new Set<string>() };
      z.km += run.distanceKm;
      z.runners.add(pid);
      zones.set(runner.neighborhood, z);
      if (pid === meId) {
        mine.km += run.distanceKm;
        mine.runs += 1;
      }
    }
  }

  const ranking: ZoneScore[] = [...zones]
    .map(([zoneId, z]) => ({ zoneId, name: getNeighborhood(zoneId)?.name ?? zoneId, km: round1(z.km), runners: z.runners.size }))
    .sort((a, b) => b.km - a.km || b.runners - a.runners || a.name.localeCompare(b.name, "it"));

  const me = meId ? byId.get(meId) : undefined;
  const month = from.toLocaleDateString("it-IT", { timeZone: "Europe/Rome", month: "long" });
  const year = romeParts(from).year;
  return {
    label: `${month} ${year}`,
    month,
    goalKm,
    km: round1(km),
    runs: done.length,
    runners: people.size,
    zones: ranking,
    mine: me
      ? {
          km: round1(mine.km),
          runs: mine.runs,
          zoneId: me.neighborhood,
          rank: (() => {
            const i = ranking.findIndex((z) => z.zoneId === me.neighborhood);
            return i < 0 ? null : i + 1;
          })(),
        }
      : undefined,
    daysLeft: Math.max(0, Math.ceil((to.getTime() - now.getTime()) / 86400_000)),
  };
}
