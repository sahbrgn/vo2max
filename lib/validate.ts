import { getDream } from "./dreams";
import { getMeetingPoint, getNeighborhood } from "./milano";
import type { Gender, Run, Runner, RunType } from "./types";

const GENDERS: Gender[] = ["donna", "uomo", "altro"];

const RUN_TYPES: RunType[] = ["easy", "lungo", "medio", "ripetute"];

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const isPace = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 150 && v <= 720;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type RunnerInput = Pick<Runner, "name" | "easyPace" | "marathonPace" | "neighborhood" | "dreamId" | "goalRace" | "bio" | "gender">;

export function validateRunner(body: Record<string, unknown>): Result<RunnerInput> {
  const name = str(body.name, 40);
  if (name.length < 2) return { ok: false, error: "Inserisci un nome di almeno 2 caratteri." };
  if (!isPace(body.easyPace) || !isPace(body.marathonPace))
    return { ok: false, error: "Ritmi non validi: usa il formato min:sec, tra 2:30 e 12:00 al km." };
  if (body.marathonPace > body.easyPace)
    return { ok: false, error: "Il ritmo maratona dovrebbe essere più veloce del ritmo facile." };
  const neighborhood = str(body.neighborhood, 40);
  if (!getNeighborhood(neighborhood)) return { ok: false, error: "Scegli un quartiere o un comune." };
  const dreamId = str(body.dreamId, 40) || undefined;
  const dream = getDream(dreamId);
  if (dreamId && !dream) return { ok: false, error: "Sogno non valido." };
  return {
    ok: true,
    value: {
      name,
      easyPace: body.easyPace,
      marathonPace: body.marathonPace,
      neighborhood,
      dreamId: dream?.id,
      // Dal catalogo il nome è quello ufficiale; altrimenti il testo scritto a mano.
      goalRace: dream ? dream.name : str(body.goalRace, 60) || undefined,
      bio: str(body.bio, 200) || undefined,
      gender: GENDERS.includes(body.gender as Gender) ? (body.gender as Gender) : undefined,
    },
  };
}

/** Al massimo quanti sottogruppi di ritmo in un'uscita. */
export const MAX_PACE_GROUPS = 4;

/** undefined = nessun sottogruppo; null = valore non valido. Restituisce i ritmi dal più veloce. */
export function parsePaceGroups(v: unknown): number[] | undefined | null {
  if (v === undefined || v === null || (Array.isArray(v) && v.length === 0)) return undefined;
  if (!Array.isArray(v) || !v.every(isPace)) return null;
  const paces = [...new Set(v as number[])].sort((a, b) => a - b);
  if (paces.length !== v.length || paces.length < 2 || paces.length > MAX_PACE_GROUPS) return null;
  return paces;
}

export type RunInput = RunFields & {
  /** Ripeti ogni settimana per questo numero di settimane (0 o assente = una volta). */
  repeatWeeks?: number;
};

type RunFields = Pick<
  Run,
  | "title"
  | "type"
  | "startsAt"
  | "meetingPoint"
  | "distanceKm"
  | "paceMin"
  | "paceMax"
  | "maxParticipants"
  | "description"
  | "forRace"
  | "womenOnly"
  | "beginner"
  | "noDrop"
  | "meetingDetail"
  | "paceGroups"
  | "routeId"
>;

export function validateRun(body: Record<string, unknown>, now = new Date()): Result<RunInput> {
  const title = str(body.title, 80);
  if (title.length < 3) return { ok: false, error: "Dai un titolo all'uscita." };
  if (!RUN_TYPES.includes(body.type as RunType)) return { ok: false, error: "Tipo di uscita non valido." };
  const startsAt = new Date(String(body.startsAt));
  if (Number.isNaN(startsAt.getTime())) return { ok: false, error: "Data e ora non valide." };
  if (startsAt < now) return { ok: false, error: "L'uscita deve essere nel futuro." };
  const meetingPoint = str(body.meetingPoint, 40);
  if (!getMeetingPoint(meetingPoint)) return { ok: false, error: "Scegli un punto di ritrovo." };
  const distanceKm = Number(body.distanceKm);
  if (!(distanceKm >= 1 && distanceKm <= 50)) return { ok: false, error: "La distanza deve essere tra 1 e 50 km." };
  const groups = parsePaceGroups(body.paceGroups);
  if (groups === null) return { ok: false, error: `Gruppi di ritmo non validi: da 2 a ${MAX_PACE_GROUPS}, diversi tra loro.` };
  // Con i sottogruppi la fascia dell'uscita va dal gruppo più veloce al più lento.
  if (groups) [body.paceMin, body.paceMax] = [groups[0], groups[groups.length - 1]];
  if (!isPace(body.paceMin) || !isPace(body.paceMax)) return { ok: false, error: "Ritmi del gruppo non validi." };
  if (body.paceMin > body.paceMax)
    return { ok: false, error: "Il ritmo più veloce deve venire prima di quello più lento." };
  const maxParticipants = Number(body.maxParticipants);
  if (!(Number.isInteger(maxParticipants) && maxParticipants >= 2 && maxParticipants <= 50))
    return { ok: false, error: "I partecipanti devono essere tra 2 e 50." };
  const forRace = str(body.forRace, 40) || undefined;
  if (forRace && !getDream(forRace)) return { ok: false, error: "Sogno non valido." };
  return {
    ok: true,
    value: {
      title,
      type: body.type as RunType,
      startsAt: startsAt.toISOString(),
      meetingPoint,
      distanceKm: Math.round(distanceKm * 10) / 10,
      paceMin: body.paceMin,
      paceMax: body.paceMax,
      maxParticipants,
      description: str(body.description, 600) || undefined,
      forRace,
      womenOnly: body.womenOnly === true,
      beginner: body.beginner === true,
      // Le uscite per principianti hanno sempre il badge "Nessuno resta indietro".
      noDrop: body.noDrop === true || body.beginner === true,
      meetingDetail: str(body.meetingDetail, 140) || undefined,
      paceGroups: groups,
      routeId: str(body.routeId, 40) || undefined,
      repeatWeeks: [4, 8, 12].includes(Number(body.repeatWeeks)) ? Number(body.repeatWeeks) : undefined,
    },
  };
}
