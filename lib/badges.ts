import { presentIds } from "./activity";
import { romeParts } from "./time";
import type { Run } from "./types";

export interface BadgeDef {
  id: string;
  icon: string;
  /** Nome del badge, con il livello raggiunto (o il primo, se non ancora raggiunto). */
  label: (level: number) => string;
  /** Come si ottiene. */
  desc: string;
  /** Unità del numero (per la card): "uscite", "km", ... */
  unit: string;
  levels: number[];
}

export interface Badge {
  id: string;
  icon: string;
  label: string;
  desc: string;
  unit: string;
  value: number;
  /** Il livello raggiunto (es. 10 uscite); 0 se ancora nessuno. */
  level: number;
  /** Il prossimo traguardo, se c'è. */
  next?: number;
  earned: boolean;
}

export interface BadgeInput {
  runnerId: string;
  /** Le uscite già partite a cui ero iscritto. */
  pastRuns: Run[];
  cheersReceived: number;
  invited: number;
}

const n = (v: number, one: string, many: string) => `${v} ${v === 1 ? one : many}`;

export const BADGES: BadgeDef[] = [
  { id: "uscite", icon: "medal", unit: "uscite", levels: [1, 5, 10, 25, 50, 100], desc: "Uscite di gruppo in cui hai confermato \"c'ero\".", label: (l) => (l <= 1 ? "Prima uscita" : `${l} uscite`) },
  { id: "km", icon: "route", unit: "km", levels: [50, 100, 250, 500, 1000], desc: "Km corsi insieme al club.", label: (l) => `${l} km insieme` },
  { id: "costanza", icon: "repeat", unit: "settimane", levels: [4, 8, 12, 26], desc: "Settimane di fila con almeno un'uscita.", label: (l) => `${l} settimane di fila` },
  { id: "organizza", icon: "flag", unit: "uscite", levels: [1, 5, 10, 25], desc: "Uscite che hai organizzato, con almeno un'altra persona.", label: (l) => (l <= 1 ? "Organizzatore" : `Organizzatore ×${l}`) },
  { id: "chiudifila", icon: "shield", unit: "volte", levels: [1, 5, 10], desc: "Uscite in cui hai fatto da chiudifila: nessuno resta indietro.", label: (l) => (l <= 1 ? "Chiudifila" : `Chiudifila ×${l}`) },
  { id: "mattino", icon: "sun", unit: "uscite", levels: [3, 10, 25], desc: "Uscite partite prima delle 7:30.", label: (l) => (l <= 3 ? "Mattiniero" : `Mattiniero ×${l}`) },
  { id: "sera", icon: "moon", unit: "uscite", levels: [3, 10, 25], desc: "Uscite partite dalle 20 in poi.", label: (l) => (l <= 3 ? "Sotto le stelle" : `Sotto le stelle ×${l}`) },
  { id: "esploratore", icon: "map", unit: "ritrovi", levels: [5, 10, 20], desc: "Punti di ritrovo diversi in cui hai corso.", label: (l) => `Esploratore · ${l} ritrovi` },
  { id: "applausi", icon: "clap", unit: "applausi", levels: [10, 50, 100], desc: "Applausi ricevuti da chi ha corso con te.", label: (l) => `${l} applausi` },
  { id: "generoso", icon: "hands", unit: "applausi", levels: [10, 50, 100], desc: "Applausi che hai dato agli altri.", label: (l) => (l <= 10 ? "Cuore grande" : `Cuore grande ×${l}`) },
  { id: "ambasciatore", icon: "users", unit: "amici", levels: [1, 3, 10], desc: "Amici entrati nel club con il tuo invito.", label: (l) => (l <= 1 ? "Ambasciatore" : `Ambasciatore · ${n(l, "amico", "amici")}`) },
];

/** Lunedì (a Milano) della settimana di una data, come numero di giorni: per contare le settimane di fila. */
function weekIndex(iso: string): number {
  const p = romeParts(new Date(iso));
  const day = Date.UTC(p.year, p.month - 1, p.day) / 86400_000;
  const dow = (new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay() + 6) % 7; // lunedì = 0
  return Math.round((day - dow) / 7);
}

function longestStreak(weeks: number[]): number {
  const set = [...new Set(weeks)].sort((a, b) => a - b);
  let best = 0;
  let cur = 0;
  for (let i = 0; i < set.length; i++) {
    cur = i > 0 && set[i] === set[i - 1] + 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
  }
  return best;
}

/** I numeri di ogni badge, dalle uscite passate. */
export function badgeValues({ runnerId, pastRuns, cheersReceived, invited }: BadgeInput): Record<string, number> {
  const confirmed = pastRuns.filter((r) => presentIds(r).has(runnerId));
  const hour = (r: Run) => {
    const p = romeParts(new Date(r.startsAt));
    return p.hour + p.minute / 60;
  };
  return {
    uscite: confirmed.length,
    km: Math.round(confirmed.reduce((s, r) => s + r.distanceKm, 0)),
    costanza: longestStreak(confirmed.map((r) => weekIndex(r.startsAt))),
    organizza: pastRuns.filter((r) => r.organizerId === runnerId && r.participants.length >= 2).length,
    chiudifila: confirmed.filter((r) => r.sweeperId === runnerId).length,
    mattino: confirmed.filter((r) => hour(r) < 7.5).length,
    sera: confirmed.filter((r) => hour(r) >= 20).length,
    esploratore: new Set(confirmed.map((r) => r.meetingPoint)).size,
    applausi: cheersReceived,
    generoso: pastRuns.reduce((s, r) => s + (r.cheers ?? []).filter((c) => c.from === runnerId).length, 0),
    ambasciatore: invited,
  };
}

const SINGULAR: Record<string, string> = { uscite: "uscita", settimane: "settimana", volte: "volta", ritrovi: "ritrovo", applausi: "applauso", amici: "amico" };
/** "1 uscita", "5 uscite". */
export const unitFor = (unit: string, v: number) => (v === 1 ? (SINGULAR[unit] ?? unit) : unit);

/** Tutti i badge con livello raggiunto e prossimo traguardo: prima quelli ottenuti. */
export function buildBadges(input: BadgeInput): Badge[] {
  const values = badgeValues(input);
  return BADGES.map((d) => {
    const value = values[d.id] ?? 0;
    const level = [...d.levels].reverse().find((l) => value >= l) ?? 0;
    const next = d.levels.find((l) => l > value);
    return { id: d.id, icon: d.icon, label: d.label(level || d.levels[0]), desc: d.desc, unit: d.unit, value, level, next, earned: level > 0 };
  }).sort((a, b) => Number(b.earned) - Number(a.earned));
}
