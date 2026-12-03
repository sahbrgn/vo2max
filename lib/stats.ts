import { presentIds } from "./activity";
import { fromRome, romeParts } from "./time";
import type { Activity, Run } from "./types";

/** Una corsa contata nelle statistiche: una corsa registrata o un'uscita di gruppo con "c'ero". */
export interface Session {
  at: string;
  km: number;
  /** Solo per le corse registrate. */
  durationSec?: number;
  group: boolean;
  meetingPoint?: string;
}

export interface WeekBar {
  /** Lunedì della settimana, ISO. */
  start: string;
  km: number;
  runs: number;
}

export interface Stats {
  week: { km: number; runs: number };
  month: { km: number; runs: number };
  year: { km: number; runs: number };
  total: { km: number; runs: number; group: number };
  /** Ultime 12 settimane, dalla più vecchia. */
  weeks: WeekBar[];
  /** Settimane di fila con almeno una corsa (quella in corso conta se c'è già una corsa). */
  streak: number;
  longest?: { km: number; at: string };
  /** Ritmo medio migliore tra le corse registrate di almeno 5 km. */
  bestPace?: { pace: number; km: number; at: string };
  bestWeek?: WeekBar;
  /** Ritmo medio delle corse registrate negli ultimi 30 giorni e nei 30 prima. */
  pace30?: number;
  pacePrev30?: number;
  favoritePoint?: { id: string; runs: number };
  /** Quando corro più spesso. */
  favoriteTime?: "mattina" | "pranzo" | "pomeriggio" | "sera";
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Lunedì 00:00 (Milano) della settimana di `d`. */
export function weekStart(d: Date): Date {
  const p = romeParts(d);
  const back = (p.weekday + 6) % 7;
  return fromRome(p.year, p.month, p.day - back, 0, 0);
}

/** Corse registrate + uscite di gruppo confermate (senza contare due volte quelle collegate). */
export function sessionsOf(activities: Activity[], pastRuns: Run[], me: string, now = new Date()): Session[] {
  const linked = new Set(activities.map((a) => a.runId).filter(Boolean));
  const byRun = new Map(pastRuns.map((r) => [r.id, r]));
  const fromActivities: Session[] = activities.map((a) => ({
    at: a.startedAt,
    km: a.distanceKm,
    durationSec: a.durationSec,
    group: !!a.runId,
    meetingPoint: a.runId ? byRun.get(a.runId)?.meetingPoint : undefined,
  }));
  const fromRuns: Session[] = pastRuns
    .filter((r) => new Date(r.startsAt) <= now && !linked.has(r.id) && presentIds(r).has(me))
    .map((r) => ({ at: r.startsAt, km: r.distanceKm, group: true, meetingPoint: r.meetingPoint }));
  return [...fromActivities, ...fromRuns].sort((a, b) => a.at.localeCompare(b.at));
}

function timeOfDay(iso: string): Stats["favoriteTime"] {
  const h = romeParts(new Date(iso)).hour;
  return h < 11 ? "mattina" : h < 15 ? "pranzo" : h < 18 ? "pomeriggio" : "sera";
}

export function buildStats(sessions: Session[], now = new Date()): Stats {
  const sum = (list: Session[]) => ({ km: round1(list.reduce((s, x) => s + x.km, 0)), runs: list.length });
  const since = (d: Date) => sessions.filter((s) => new Date(s.at) >= d && new Date(s.at) <= now);
  const p = romeParts(now);
  const thisWeek = weekStart(now);

  const weeks: WeekBar[] = [];
  for (let i = 11; i >= 0; i--) {
    const sp = romeParts(thisWeek);
    const start = fromRome(sp.year, sp.month, sp.day - i * 7, 0, 0);
    const end = fromRome(sp.year, sp.month, sp.day - i * 7 + 7, 0, 0);
    const list = sessions.filter((s) => new Date(s.at) >= start && new Date(s.at) < end);
    weeks.push({ start: start.toISOString(), ...sum(list) });
  }

  // Settimane di fila, contando all'indietro da questa (o dalla scorsa, se questa è ancora vuota).
  const weekKeys = new Set(sessions.map((s) => weekStart(new Date(s.at)).toISOString()));
  let streak = 0;
  let cursor = weekKeys.has(thisWeek.toISOString()) ? thisWeek : weekStart(new Date(thisWeek.getTime() - 86400_000));
  while (weekKeys.has(cursor.toISOString())) {
    streak++;
    cursor = weekStart(new Date(cursor.getTime() - 86400_000));
  }

  const longest = sessions.reduce<Session | undefined>((best, s) => (!best || s.km > best.km ? s : best), undefined);
  const timed = sessions.filter((s) => s.durationSec && s.km >= 5);
  const best = timed.reduce<Session | undefined>(
    (b, s) => (!b || s.durationSec! / s.km < b.durationSec! / b.km ? s : b),
    undefined,
  );
  const allWeeks = new Map<string, Session[]>();
  for (const s of sessions) {
    const k = weekStart(new Date(s.at)).toISOString();
    allWeeks.set(k, [...(allWeeks.get(k) ?? []), s]);
  }
  const bestWeek = [...allWeeks]
    .map(([start, list]) => ({ start, ...sum(list) }))
    .sort((a, b) => b.km - a.km || b.start.localeCompare(a.start))[0];

  const avgPace = (list: Session[]) => {
    const t = list.filter((s) => s.durationSec);
    const km = t.reduce((a, s) => a + s.km, 0);
    return km > 0 ? Math.round(t.reduce((a, s) => a + s.durationSec!, 0) / km) : undefined;
  };
  const d30 = new Date(now.getTime() - 30 * 86400_000);
  const d60 = new Date(now.getTime() - 60 * 86400_000);
  const last30 = sessions.filter((s) => new Date(s.at) >= d30 && new Date(s.at) <= now);
  const prev30 = sessions.filter((s) => new Date(s.at) >= d60 && new Date(s.at) < d30);

  const points = new Map<string, number>();
  for (const s of sessions) if (s.meetingPoint) points.set(s.meetingPoint, (points.get(s.meetingPoint) ?? 0) + 1);
  const fav = [...points].sort((a, b) => b[1] - a[1])[0];
  const times = new Map<string, number>();
  for (const s of sessions) times.set(timeOfDay(s.at)!, (times.get(timeOfDay(s.at)!) ?? 0) + 1);
  const favTime = [...times].sort((a, b) => b[1] - a[1])[0];

  return {
    week: sum(since(thisWeek)),
    month: sum(since(fromRome(p.year, p.month, 1, 0, 0))),
    year: sum(since(fromRome(p.year, 1, 1, 0, 0))),
    total: { ...sum(sessions), group: sessions.filter((s) => s.group).length },
    weeks,
    streak,
    longest: longest && { km: longest.km, at: longest.at },
    bestPace: best && { pace: Math.round(best.durationSec! / best.km), km: best.km, at: best.at },
    bestWeek: bestWeek && bestWeek.km > 0 ? bestWeek : undefined,
    pace30: avgPace(last30),
    pacePrev30: avgPace(prev30),
    favoritePoint: fav && { id: fav[0], runs: fav[1] },
    favoriteTime: favTime?.[0] as Stats["favoriteTime"],
  };
}
