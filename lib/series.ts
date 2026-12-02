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
