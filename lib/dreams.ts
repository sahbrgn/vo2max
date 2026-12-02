import { filterRuns } from "./match";
import type { Run, Runner } from "./types";

/**
 * "Il mio sogno": una gara di Milano e dintorni o un traguardo personale.
 * Date verificate sui siti ufficiali il 2 dicembre 2026. Quando una data non è ancora
 * pubblicata dall'organizzatore, `confirmed` è false e l'app mostra "data da confermare".
 */
export interface Dream {
  id: string;
  kind: "gara" | "traguardo";
  name: string;
  /** Nome breve per etichette e badge. */
  short: string;
  distanceKm: number;
  /** Solo per le gare: AAAA-MM-GG. Se non confermata, serve solo per l'ordine e il mese. */
  date?: string;
  /** La data è stata pubblicata dall'organizzatore. */
  confirmed?: boolean;
  /** Sito ufficiale della gara. */
  site?: string;
  city?: string;
}

export const DREAMS: Dream[] = [
  {
    id: "stramilano",
    kind: "gara",
    name: "Stramilano Half Marathon",
    short: "Stramilano",
    distanceKm: 21.1,
    date: "2027-03-21",
    confirmed: true,
    site: "https://www.stramilano.it",
    city: "Milano",
  },
  {
    id: "milano-marathon",
    kind: "gara",
    name: "Milano Marathon",
    short: "Milano Marathon",
    distanceKm: 42.2,
    date: "2027-04-04",
    confirmed: true,
    site: "https://www.milanomarathon.it",
    city: "Milano",
  },
  {
    id: "deejay-ten",
    kind: "gara",
    name: "Deejay Ten Milano",
    short: "Deejay Ten",
    distanceKm: 10,
    // Non ancora pubblicata: di solito il primo weekend di ottobre.
    date: "2027-10-03",
    confirmed: false,
    site: "https://www.deejay.it/deejayten/",
    city: "Milano",
  },
  {
    id: "milano21",
    kind: "gara",
    name: "Milano21 Half Marathon",
    short: "Milano21",
    distanceKm: 21.1,
    date: "2027-11-28",
    confirmed: true,
    site: "https://followyourpassion.it/en/powerademilanohalfmarathon/",
    city: "Milano",
  },
  { id: "goal-10k", kind: "traguardo", name: "I miei primi 10 km", short: "Primi 10 km", distanceKm: 10 },
  { id: "goal-half", kind: "traguardo", name: "La mia prima mezza maratona", short: "Prima mezza", distanceKm: 21.1 },
  { id: "goal-marathon", kind: "traguardo", name: "La mia prima maratona", short: "Prima maratona", distanceKm: 42.2 },
];

export const RACES = DREAMS.filter((d) => d.kind === "gara");

export function getDream(id?: string | null): Dream | undefined {
  return id ? DREAMS.find((d) => d.id === id) : undefined;
}

/** Il sogno di un runner, come testo: dal catalogo o scritto a mano. */
export function dreamLabel(r: Pick<Runner, "dreamId" | "goalRace">): string | undefined {
  return getDream(r.dreamId)?.name ?? r.goalRace ?? undefined;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9àèéìòù]+/g, " ").trim();

/** Stesso sogno: stessa voce del catalogo, oppure lo stesso testo scritto a mano. */
export function sameDream(a: Pick<Runner, "dreamId" | "goalRace">, b: Pick<Runner, "dreamId" | "goalRace">): boolean {
  if (a.dreamId || b.dreamId) return !!a.dreamId && a.dreamId === b.dreamId;
  return !!a.goalRace && !!b.goalRace && norm(a.goalRace) === norm(b.goalRace);
}

/** Differenza di ritmo facile (s/km) entro cui due runner "corrono insieme". */
export const PACE_MATCH = 30;

/** Runner con il mio stesso sogno, dal ritmo più simile al mio. */
export function dreamMates(me: Runner, runners: Iterable<Runner>, limit = 10): Runner[] {
  return [...runners]
    .filter((r) => r.id !== me.id && sameDream(me, r))
    .map((r) => ({ r, gap: Math.abs(r.easyPace - me.easyPace) }))
    .sort((x, y) => x.gap - y.gap || x.r.name.localeCompare(y.r.name))
    .slice(0, limit)
    .map((x) => x.r);
}

export function similarPace(me: Runner, other: Runner): boolean {
  return Math.abs(me.easyPace - other.easyPace) <= PACE_MATCH;
}

/** Runner che si preparano per un sogno del catalogo. */
export function preparing(dreamId: string, runners: Iterable<Runner>): Runner[] {
  return [...runners].filter((r) => r.dreamId === dreamId).sort((a, b) => a.easyPace - b.easyPace);
}

/** Prossime uscite di preparazione per un sogno del catalogo. */
export function prepRuns(dreamId: string, runs: Run[], now = new Date()): Run[] {
  return filterRuns(runs, { now, includeFull: true }).filter((r) => r.forRace === dreamId);
}

/** "tra 18 settimane", "tra 5 giorni", "oggi"… per una data AAAA-MM-GG. */
export function countdown(date: string, now = new Date()): string {
  const target = new Date(`${date}T12:00:00Z`).getTime();
  const days = Math.round((target - now.getTime()) / 86400_000);
  if (days < 0) return "conclusa";
  if (days === 0) return "oggi";
  if (days === 1) return "domani";
  if (days < 21) return `tra ${days} giorni`;
  return `tra ${Math.round(days / 7)} settimane`;
}

/** Gare future, dalla più vicina. */
export function upcomingRaces(now = new Date()): Dream[] {
  const today = now.toISOString().slice(0, 10);
  return RACES.filter((r) => (r.date ?? "") >= today).sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
}

export function formatRaceDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
}

/** Data da mostrare: completa se confermata, altrimenti solo il mese e "da confermare". */
export function raceWhen(d: Dream): string {
  if (!d.date) return "";
  if (d.confirmed) return formatRaceDate(d.date);
  const month = new Date(`${d.date}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  return `${month} · data da confermare`;
}

/** Conto alla rovescia solo per le date confermate. */
export function raceCountdown(d: Dream, now = new Date()): string | undefined {
  return d.date && d.confirmed ? countdown(d.date, now) : undefined;
}
