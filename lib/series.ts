import { TZ } from "./time";
import type { Run } from "./types";

/** "Ogni domenica" per le uscite ripetute ogni settimana. */
export function seriesLabel(run: Run): string | null {
  if (!run.seriesId) return null;
  const day = new Date(run.startsAt).toLocaleDateString("it-IT", { timeZone: TZ, weekday: "long" });
  return `Ogni ${day}`;
}

/** Le prossime date della stessa serie, dopo questa. */
export function nextInSeries(runs: Run[], run: Run): Run[] {
  if (!run.seriesId) return [];
  return runs.filter((r) => r.seriesId === run.seriesId && r.startsAt > run.startsAt).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Posizione in lista d'attesa (1 = la prima), 0 se non c'è. */
export function waitPosition(run: Run, runnerId: string | undefined): number {
  return runnerId ? (run.waitlist ?? []).indexOf(runnerId) + 1 : 0;
}

/** Un'uscita fissa del club: una serie settimanale con le sue prossime date. */
export interface FixedRun {
  seriesId: string;
  /** La prossima data (ancora da partire). */
  next: Run;
  /** Tutte le prossime date, in ordine. */
  upcoming: Run[];
  /** Giorno della settimana a Milano, 1 = lunedì … 7 = domenica. */
  weekday: number;
}

const WEEKDAY_NUM: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** Le uscite fisse (serie settimanali) con almeno una data futura, dal lunedì alla domenica e per orario. */
export function fixedRuns(runs: Run[], now = new Date()): FixedRun[] {
  const bySeries = new Map<string, Run[]>();
  for (const r of runs) {
    if (!r.seriesId || new Date(r.startsAt) <= now) continue;
    bySeries.set(r.seriesId, [...(bySeries.get(r.seriesId) ?? []), r]);
  }
  const time = (r: Run) => new Date(r.startsAt).toLocaleTimeString("it-IT", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  return [...bySeries]
    .map(([seriesId, list]) => {
      const upcoming = list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      const day = new Date(upcoming[0].startsAt).toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" });
      return { seriesId, next: upcoming[0], upcoming, weekday: WEEKDAY_NUM[day] ?? 7 };
    })
    .sort((a, b) => a.weekday - b.weekday || time(a.next).localeCompare(time(b.next)));
}

/** Iscritto a tutte le prossime date della serie (in lista d'attesa non conta). */
export function joinedAll(f: FixedRun, runnerId: string | undefined): boolean {
  return !!runnerId && f.upcoming.every((r) => r.participants.includes(runnerId));
}
