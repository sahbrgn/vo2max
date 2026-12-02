import { getMeetingPoint } from "./milano";
import { estimatedMinutes } from "./pace";
import { TZ, formatTime, romeParts } from "./time";
import type { Run, RunType } from "./types";
import type { RunFilters } from "./match";

export interface DayGroup {
  key: string;
  /** "Oggi", "Domani", "Sabato"… */
  label: string;
  /** "mercoledì 2 dicembre" per Oggi/Domani, "5 dicembre" per gli altri giorni. */
  sub: string;
  runs: Run[];
}

const dayKey = (d: Date) => {
  const p = romeParts(d);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Raggruppa le uscite (già ordinate per data) per giorno, nel fuso di Milano. */
export function groupRunsByDay(runs: Run[], now = new Date()): DayGroup[] {
  const today = dayKey(now);
  const tomorrow = dayKey(new Date(now.getTime() + 86400_000));
  const groups: DayGroup[] = [];
  for (const run of runs) {
    const d = new Date(run.startsAt);
    const key = dayKey(d);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      const weekday = d.toLocaleDateString("it-IT", { timeZone: TZ, weekday: "long" });
      const dayMonth = d.toLocaleDateString("it-IT", { timeZone: TZ, day: "numeric", month: "long" });
      const label = key === today ? "Oggi" : key === tomorrow ? "Domani" : capitalize(weekday);
      const sub = key === today || key === tomorrow ? `${weekday} ${dayMonth}` : dayMonth;
      g = { key, label, sub, runs: [] };
      groups.push(g);
    }
    g.runs.push(run);
  }
  return groups;
}

/** Orario di rientro stimato, con il ritmo medio del gruppo. */
export function endTime(run: Pick<Run, "startsAt" | "distanceKm" | "paceMin" | "paceMax">): string {
  const minutes = estimatedMinutes(run.distanceKm, run.paceMin, run.paceMax);
  return formatTime(new Date(new Date(run.startsAt).getTime() + minutes * 60_000).toISOString());
}

/** Filtri rapidi della home. */
export type QuickFilter = "tutte" | "perme" | "weekend" | "vicino";

export const QUICK_FILTERS: { key: QuickFilter; label: string; needsProfile: boolean }[] = [
  { key: "tutte", label: "Tutte", needsProfile: false },
  { key: "perme", label: "Per me", needsProfile: true },
  { key: "weekend", label: "Weekend", needsProfile: false },
  { key: "vicino", label: "Vicino", needsProfile: true },
];

export function quickFilterToFilters(q: QuickFilter): RunFilters {
  switch (q) {
    case "perme":
      return { onlyCompatible: true };
    case "weekend":
      return { weekdays: [6, 0] };
    case "vicino":
      return { maxDistanceFromHome: 5 };
    default:
      return {};
  }
}

/** Unisce il filtro rapido con quelli del pannello "Filtri" (il pannello vince sugli stessi campi). */
export function combineFilters(q: QuickFilter, advanced: RunFilters): RunFilters {
  const quick = quickFilterToFilters(q);
  const { hideFull, ...rest } = advanced;
  return {
    ...quick,
    ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && !(Array.isArray(v) && v.length === 0))),
    // Le uscite al completo si vedono: ci si può mettere in lista d'attesa.
    includeFull: !hideFull,
  };
}

/** Quanti filtri del pannello sono attivi (per il contatore sul pulsante). */
export function countAdvanced(f: RunFilters): number {
  return (
    (f.types?.length ? 1 : 0) +
    (f.weekdays?.length ? 1 : 0) +
    (f.timeOfDay ? 1 : 0) +
    (f.area ? 1 : 0) +
    (f.safety?.length ? 1 : 0) +
    (f.maxDistanceFromHome != null ? 1 : 0) +
    (f.hideFull ? 1 : 0)
  );
}

const SHORT_LABEL: Record<RunType, string> = {
  easy: "Corsa facile",
  lungo: "Lungo",
  medio: "Medio",
  ripetute: "Ripetute",
};

/** Titolo proposto nella creazione guidata, es. "Lungo 24 km – Darsena". */
export function suggestTitle(type: RunType, distanceKm: number, meetingPointId: string): string {
  const km = String(Math.round(distanceKm * 10) / 10).replace(".", ",");
  const place = getMeetingPoint(meetingPointId)?.name.split(" – ")[0];
  return place ? `${SHORT_LABEL[type]} ${km} km – ${place}` : `${SHORT_LABEL[type]} ${km} km`;
}

/** Iniziali per gli avatar. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
