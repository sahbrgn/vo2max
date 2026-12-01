import { randomUUID } from "node:crypto";
import type { Db, Run, Runner } from "../types";
import type { RunInput, RunnerInput } from "../validate";

export type StoreResult<T> = { ok: true; value: T } | { ok: false; error: string; status: number };

export const fail = (error: string, status: number): StoreResult<never> => ({ ok: false, error, status });
export const ok = <T>(value: T): StoreResult<T> => ({ ok: true, value });

export const ERR = {
  runNotFound: () => fail("Uscita non trovata.", 404),
  noProfile: () => fail("Crea prima il tuo profilo.", 400),
  started: () => fail("L'uscita è già partita.", 400),
  full: () => fail("L'uscita è al completo.", 409),
  organizerLeave: () => fail("Sei l'organizzatore: se non puoi esserci, annulla l'uscita.", 400),
  notOrganizer: () => fail("Solo chi ha organizzato l'uscita può annullarla.", 403),
  notParticipant: () => fail("Iscriviti all'uscita per scrivere nella chat.", 403),
};

/**
 * Accesso ai dati. Due implementazioni con le stesse regole:
 * file JSON locale (sviluppo) e Postgres (produzione, es. Supabase).
 */
export interface Store {
  getState(): Promise<Db>;
  /** Crea il profilo, o lo aggiorna se `id` esiste già. */
  saveRunner(id: string | undefined, input: RunnerInput): Promise<Runner>;
  createRun(organizerId: string, input: RunInput): Promise<StoreResult<Run>>;
  deleteRun(runId: string, runnerId: string): Promise<StoreResult<null>>;
  setParticipation(runId: string, runnerId: string, action: "join" | "leave"): Promise<StoreResult<Run>>;
  addMessage(runId: string, runnerId: string, text: string): Promise<StoreResult<Run>>;
  /** Sostituisce i dati dimostrativi (runner di esempio e uscite `demo-*`). */
  seed(db: Db): Promise<void>;
}

export function newId(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

/** Tutti i campi modificabili del profilo, espliciti: un campo assente viene svuotato. */
export function runnerFields(input: RunnerInput): RunnerInput {
  return {
    name: input.name,
    easyPace: input.easyPace,
    marathonPace: input.marathonPace,
    neighborhood: input.neighborhood,
    goalRace: input.goalRace,
    bio: input.bio,
  };
}
