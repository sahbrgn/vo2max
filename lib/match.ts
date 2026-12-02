import { distanceKm } from "./geo";
import { getMeetingPoint, getNeighborhood } from "./milano";
import { romeParts } from "./time";
import type { SafetyTag } from "./safety";
import type { Run, Runner, RunType } from "./types";

export type Fit = "perfetto" | "adatto" | "fuori";

/** Tolleranza (s/km) entro cui un gruppo è ancora "adatto". */
export const PACE_TOLERANCE = 15;

/** Il ritmo che il runner terrebbe naturalmente in questo tipo di uscita. */
export function targetPace(runner: Runner, type: RunType): number {
  switch (type) {
    case "easy":
      return runner.easyPace;
    case "lungo":
      // I lunghi si corrono tra il ritmo facile e il ritmo maratona, più vicini al facile.
      return Math.round(runner.easyPace * 0.7 + runner.marathonPace * 0.3);
    case "medio":
      return runner.marathonPace;
    case "ripetute":
      // Le ripetute hanno un ritmo per ogni frazione: il riferimento è il ritmo gara.
      return runner.marathonPace;
  }
}

/** Quanti s/km il runner è fuori dalla fascia del gruppo (0 se dentro). */
export function paceGap(runner: Runner, run: Pick<Run, "type" | "paceMin" | "paceMax">): number {
  const p = targetPace(runner, run.type);
  if (p < run.paceMin) return run.paceMin - p;
  if (p > run.paceMax) return p - run.paceMax;
  return 0;
}

export function paceFit(runner: Runner, run: Pick<Run, "type" | "paceMin" | "paceMax">): Fit {
  const gap = paceGap(runner, run);
  if (gap === 0) return "perfetto";
  if (gap <= PACE_TOLERANCE) return "adatto";
  return "fuori";
}

/** Distanza dal quartiere del runner al punto di ritrovo, in km. */
export function distanceFromHome(runner: Runner, run: Pick<Run, "meetingPoint">): number | null {
  const home = getNeighborhood(runner.neighborhood);
  const mp = getMeetingPoint(run.meetingPoint);
  if (!home || !mp) return null;
  return distanceKm(home, mp);
}

export interface RunFilters {
  types?: RunType[];
  /** Giorni della settimana a Milano, 0 = domenica. */
  weekdays?: number[];
  /** Fascia oraria di partenza. */
  timeOfDay?: "mattina" | "pranzo" | "sera";
  maxDistanceFromHome?: number;
  /** Dove si trova il ritrovo: dentro Milano o in un comune vicino. */
  area?: "milano" | "hinterland";
  onlyCompatible?: boolean;
  /** Solo uscite con questi badge di sicurezza (tutti). */
  safety?: SafetyTag[];
  /** Includere le uscite piene. */
  includeFull?: boolean;
  /** Nell'elenco: nascondere le uscite piene (di base si vedono, c'è la lista d'attesa). */
  hideFull?: boolean;
  now?: Date;
}

export function timeOfDay(date: Date): "mattina" | "pranzo" | "sera" {
  const h = romeParts(date).hour;
  if (h < 11) return "mattina";
  if (h < 16) return "pranzo";
  return "sera";
}

export function isFull(run: Run): boolean {
  return run.participants.length >= run.maxParticipants;
}

export function filterRuns(runs: Run[], filters: RunFilters, me?: Runner | null): Run[] {
  const now = filters.now ?? new Date();
  return runs
    .filter((run) => {
      const start = new Date(run.startsAt);
      if (start < now) return false;
      if (filters.types?.length && !filters.types.includes(run.type)) return false;
      if (filters.weekdays?.length && !filters.weekdays.includes(romeParts(start).weekday)) return false;
      if (filters.timeOfDay && timeOfDay(start) !== filters.timeOfDay) return false;
      if (filters.safety?.length && !filters.safety.every((t) => run[t])) return false;
      if (filters.area) {
        const inMilano = getMeetingPoint(run.meetingPoint)?.city === "Milano";
        if ((filters.area === "milano") !== inMilano) return false;
      }
      if (!filters.includeFull && isFull(run) && !(me && run.participants.includes(me.id))) return false;
      if (me) {
        if (filters.onlyCompatible && paceFit(me, run) === "fuori") return false;
        if (filters.maxDistanceFromHome != null) {
          const d = distanceFromHome(me, run);
          if (d != null && d > filters.maxDistanceFromHome) return false;
        }
      }
      return true;
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/**
 * Le uscite consigliate: compatibili con il ritmo, ordinate per affinità
 * (ritmo, poi distanza da casa, poi data).
 */
export function recommendRuns(runs: Run[], me: Runner, now = new Date(), limit = 3): Run[] {
  const fitRank: Record<Fit, number> = { perfetto: 0, adatto: 1, fuori: 2 };
  return filterRuns(runs, { now, onlyCompatible: true }, me)
    .filter((r) => !r.participants.includes(me.id))
    .map((r) => ({ r, fit: fitRank[paceFit(me, r)], d: distanceFromHome(me, r) ?? 99 }))
    .sort((a, b) => a.fit - b.fit || a.d - b.d || a.r.startsAt.localeCompare(b.r.startsAt))
    .slice(0, limit)
    .map((x) => x.r);
}
