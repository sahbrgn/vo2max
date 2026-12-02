import type { Activity, ActivitySource, Run } from "./types";

export type ActivityInput = Pick<Activity, "source" | "startedAt" | "distanceKm" | "durationSec" | "elevationGain" | "route" | "externalId">;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const SOURCES: ActivitySource[] = ["gpx", "tcx", "fit", "garmin", "strava"];
export const MAX_ROUTE_POINTS = 300;
/** Ritmo medio accettato: da 2:30 a 20:00 al km (anche camminate veloci, non la bici). */
export const MIN_PACE = 150;
export const MAX_PACE = 1200;

/** Controlla il riassunto della corsa che arriva dal telefono (il file non lascia mai il telefono). */
export function validateActivity(body: Record<string, unknown>, now = new Date()): Result<ActivityInput> {
  const source = body.source as ActivitySource;
  if (!SOURCES.includes(source)) return { ok: false, error: "Origine della corsa non valida." };
  const started = typeof body.startedAt === "string" ? new Date(body.startedAt) : null;
  if (!started || Number.isNaN(started.getTime())) return { ok: false, error: "Data della corsa non valida." };
  if (started.getTime() > now.getTime() + 10 * 60_000) return { ok: false, error: "La corsa è nel futuro: controlla l'ora dell'orologio." };
  if (started.getFullYear() < 2000) return { ok: false, error: "Data della corsa non valida." };
  const km = body.distanceKm;
  const sec = body.durationSec;
  if (typeof km !== "number" || !Number.isFinite(km) || km < 0.2 || km > 300) return { ok: false, error: "Distanza non valida." };
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 60 || sec > 48 * 3600) return { ok: false, error: "Durata non valida." };
  const pace = sec / km;
  if (pace < MIN_PACE) return { ok: false, error: "Troppo veloce per essere una corsa: era un giro in bici?" };
  if (pace > MAX_PACE) return { ok: false, error: "Troppo lenta per essere una corsa." };
  const route = Array.isArray(body.route) ? body.route : [];
  if (route.length > MAX_ROUTE_POINTS) return { ok: false, error: "Percorso troppo lungo." };
  const okPoint = (p: unknown): p is [number, number] =>
    Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n)) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
  if (!route.every(okPoint)) return { ok: false, error: "Percorso non valido." };
  const gain = body.elevationGain;
  const externalId = typeof body.externalId === "string" && body.externalId ? body.externalId.slice(0, 80) : undefined;
  return {
    ok: true,
    value: {
      source,
      startedAt: started.toISOString(),
      distanceKm: Math.round(km * 100) / 100,
      durationSec: Math.round(sec),
      elevationGain: typeof gain === "number" && Number.isFinite(gain) && gain >= 0 && gain < 10_000 ? Math.round(gain) : undefined,
      route: route.map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5] as [number, number]),
      externalId,
    },
  };
}

/** Una corsa appartiene a un'uscita se parte da 45 minuti prima a 2 ore dopo l'orario dell'uscita. */
export const LINK_BEFORE_MS = 45 * 60_000;
export const LINK_AFTER_MS = 2 * 3600_000;

/** L'uscita (tra quelle a cui ero iscritto) più vicina all'ora di inizio della corsa. */
export function matchRun(runs: Run[], runnerId: string, startedAt: string): Run | undefined {
  const t = new Date(startedAt).getTime();
  return runs
    .filter((r) => r.participants.includes(runnerId))
    .filter((r) => {
      const s = new Date(r.startsAt).getTime();
      return t >= s - LINK_BEFORE_MS && t <= s + LINK_AFTER_MS;
    })
    .sort((a, b) => Math.abs(new Date(a.startsAt).getTime() - t) - Math.abs(new Date(b.startsAt).getTime() - t))[0];
}

/** Due corse con inizio entro un minuto sono la stessa corsa caricata due volte. */
export const DUPLICATE_MS = 60_000;

/** Chi ha confermato "c'ero". */
export function presentIds(run: Run): Set<string> {
  return new Set((run.checkins ?? []).filter((c) => c.present && run.participants.includes(c.runnerId)).map((c) => c.runnerId));
}

/** Ritmo medio in secondi al km. */
export const activityPace = (a: Pick<Activity, "distanceKm" | "durationSec">) => Math.round(a.durationSec / a.distanceKm);

/** "1:02:15" o "48:03". */
export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.round(sec % 60);
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return `${h ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}
