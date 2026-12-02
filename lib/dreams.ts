import { filterRuns } from "./match";
import type { Run, Runner } from "./types";

/**
 * "Il mio sogno": una gara di Milano e dintorni o un traguardo personale.
 * Date verificate il 2 dicembre 2026 sui siti ufficiali e sul calendario di Finishers.
 * Quando una data non è ancora pubblicata, `confirmed` è false: l'app mostra il periodo
 * indicato dalle fonti (`approx`, es. "inizio ottobre 2027") e la scritta "da confermare".
 */
export interface Dream {
  id: string;
  kind: "gara" | "traguardo";
  name: string;
  /** Nome breve per etichette e badge. */
  short: string;
  distanceKm: number;
  /** Solo per le gare: tutte le distanze proposte nello stesso giorno, dalla più lunga. */
  distances?: number[];
  /** Periodo indicato dalle fonti quando la data non è confermata. */
  approx?: string;
  /** Dove si corre, se non è in città. */
  place?: string;
  /** Da dove vengono data e distanze. */
  sources?: { label: string; url: string }[];
  /** Solo per le gare: AAAA-MM-GG. Se non confermata, serve solo per l'ordine e il mese. */
  date?: string;
  /** La data è stata pubblicata dall'organizzatore. */
  confirmed?: boolean;
  /** Sito ufficiale della gara. */
  site?: string;
  city?: string;
}

const FINISHERS_MONZA = "https://www.finishers.com/en/destinations/europe/italy/lombardy-3/monza-et-de-la-brianza/monza";

export const DREAMS: Dream[] = [
  {
    id: "run-for-life",
    kind: "gara",
    name: "Run For Life",
    short: "Run For Life",
    distanceKm: 21.1,
    distances: [21.1, 10, 5],
    date: "2027-03-07",
    confirmed: true,
    city: "Monza",
    place: "Autodromo Nazionale",
    site: "https://www.finishers.com/en/event/run-for-life",
    sources: [{ label: "Finishers", url: "https://www.finishers.com/en/event/run-for-life" }],
  },
  {
    id: "stramilano",
    kind: "gara",
    name: "Stramilano Half Marathon",
    short: "Stramilano",
    distanceKm: 21.1,
    distances: [21.1, 10, 5],
    date: "2027-03-21",
    confirmed: true,
    city: "Milano",
    site: "https://www.stramilano.it",
    sources: [
      { label: "Sito ufficiale", url: "https://www.stramilano.it/runs/stramilano-half-marathon-21-km/regulations/?lang=en" },
      { label: "Finishers", url: "https://www.finishers.com/en/event/milan-half-marathon-stramilano" },
    ],
  },
  {
    id: "milano-marathon",
    kind: "gara",
    name: "Milano Marathon",
    short: "Milano Marathon",
    distanceKm: 42.2,
    distances: [42.2],
    date: "2027-04-04",
    confirmed: true,
    city: "Milano",
    site: "https://www.milanomarathon.it",
    sources: [
      { label: "Sito ufficiale", url: "https://www.milanomarathon.it/en/marathon/" },
      { label: "Finishers", url: "https://www.finishers.com/en/event/milan-marathon" },
    ],
  },
  {
    id: "10kappa-monza",
    kind: "gara",
    name: "10Kappa di Monza",
    short: "10Kappa",
    distanceKm: 10,
    distances: [10],
    // Ordine nel calendario: il giorno esatto non è ancora pubblicato.
    date: "2027-09-15",
    approx: "metà settembre 2027",
    confirmed: false,
    city: "Monza",
    site: FINISHERS_MONZA,
    sources: [{ label: "Finishers", url: FINISHERS_MONZA }],
  },
  {
    id: "monza21",
    kind: "gara",
    name: "Monza21 Half Marathon",
    short: "Monza21",
    distanceKm: 21.1,
    distances: [21.1, 10, 5],
    date: "2027-10-02",
    approx: "inizio ottobre 2027",
    confirmed: false,
    city: "Monza",
    site: "https://www.finishers.com/en/event/monza21-half-marathon-in-monza",
    sources: [{ label: "Finishers", url: "https://www.finishers.com/en/event/monza21-half-marathon-in-monza" }],
  },
  {
    id: "deejay-ten",
    kind: "gara",
    name: "Deejay Ten Milano",
    short: "Deejay Ten",
    distanceKm: 10,
    distances: [10, 5],
    date: "2027-10-03",
    approx: "ottobre 2027",
    confirmed: false,
    city: "Milano",
    site: "https://www.endu.net/events/deejay-ten-milano-2",
    sources: [{ label: "Endu", url: "https://www.endu.net/events/deejay-ten-milano-2" }],
  },
  {
    id: "milano21",
    kind: "gara",
    name: "Milano21 Half Marathon",
    short: "Milano21",
    distanceKm: 21.1,
    distances: [21.1, 10],
    date: "2027-11-28",
    confirmed: true,
    city: "Milano",
    site: "https://followyourpassion.it/en/powerademilanohalfmarathon/",
    sources: [
      { label: "Organizzatore", url: "https://followyourpassion.it/en/powerademilanohalfmarathon/" },
      { label: "Finishers", url: "https://www.finishers.com/en/event/milano21-half-marathon-in-milan" },
    ],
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

/** Data da mostrare: completa se confermata, altrimenti il periodo indicato dalle fonti. */
export function raceWhen(d: Dream): string {
  if (!d.date) return "";
  if (d.confirmed) return formatRaceDate(d.date);
  const period = d.approx ?? new Date(`${d.date}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", year: "numeric" });
  return `${period} · data da confermare`;
}

export const fmtKm = (km: number) => String(km).replace(".", ",");

/** Categoria di distanza, per i filtri della pagina Gare. */
export type DistanceKind = "5" | "10" | "mezza" | "maratona";
export const DISTANCE_LABEL: Record<DistanceKind, string> = { "5": "5 km", "10": "10 km", mezza: "Mezza", maratona: "Maratona" };

export function distanceKind(km: number): DistanceKind {
  if (km >= 40) return "maratona";
  if (km >= 20) return "mezza";
  if (km >= 8) return "10";
  return "5";
}

export function offers(d: Dream, kind: DistanceKind): boolean {
  return (d.distances ?? [d.distanceKm]).some((km) => distanceKind(km) === kind);
}

/** Settimane di preparazione consigliate per la distanza principale. */
export function prepWeeks(km: number): [number, number] {
  const k = distanceKind(km);
  return k === "maratona" ? [16, 20] : k === "mezza" ? [10, 12] : k === "10" ? [6, 8] : [4, 6];
}

/** Consiglio breve sulla preparazione, in base al tempo che manca. */
export function prepAdvice(d: Dream, now = new Date()): string | undefined {
  if (!d.date) return undefined;
  const [min, max] = prepWeeks(d.distanceKm);
  const weeks = Math.floor((new Date(`${d.date}T12:00:00Z`).getTime() - now.getTime()) / (7 * 86400_000));
  const what = { maratona: "una maratona", mezza: "una mezza maratona", "10": "una 10 km", "5": "una 5 km" }[distanceKind(d.distanceKm)];
  if (weeks < 0) return undefined;
  if (weeks > max) return `Per ${what} servono ${min}-${max} settimane: hai tutto il tempo per costruire la base.`;
  if (weeks >= min) return `Per ${what} servono ${min}-${max} settimane: è il momento giusto per iniziare.`;
  return `Per ${what} servono ${min}-${max} settimane: il tempo è poco, punta a goderti la gara.`;
}

/** Evento .ics per "Aggiungi al calendario" (giornata intera). */
export function raceIcs(d: Dream): string | undefined {
  if (!d.date || !d.confirmed) return undefined;
  const day = d.date.replace(/-/g, "");
  const next = new Date(`${d.date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const end = next.toISOString().slice(0, 10).replace(/-/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nafas Run Club//Gare//IT",
    "BEGIN:VEVENT",
    `UID:${d.id}-${day}@nafas`,
    `DTSTAMP:${day}T000000Z`,
    `DTSTART;VALUE=DATE:${day}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${d.name}`,
    `LOCATION:${[d.place, d.city].filter(Boolean).join(", ")}`,
    `DESCRIPTION:${(d.distances ?? [d.distanceKm]).map(fmtKm).join(" / ")} km${d.site ? ` - ${d.site}` : ""}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Conto alla rovescia solo per le date confermate. */
export function raceCountdown(d: Dream, now = new Date()): string | undefined {
  return d.date && d.confirmed ? countdown(d.date, now) : undefined;
}
