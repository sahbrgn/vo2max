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

/** Un utente registrato con l'email. Il profilo da runner arriva dopo il primo accesso. */
export interface Account {
  id: string;
  email: string;
  runnerId?: string;
  createdAt: string;
}

/** Chi sta usando l'app in questa sessione. */
export interface SessionInfo {
  /** Assente per le sessioni dimostrative (runner di esempio, solo in sviluppo/demo). */
  account: Account | null;
  runnerId: string | null;
}

/**
 * Accesso ai dati. Due implementazioni con le stesse regole:
 * file JSON locale (sviluppo) e Postgres (produzione, es. Supabase).
 * I token di accesso e di sessione arrivano già cifrati (hash SHA-256).
 */
export interface Store {
  getState(): Promise<Db>;
  getRunner(id: string): Promise<Runner | null>;
  /** Aggiorna il profilo `id`, oppure ne crea uno nuovo collegato all'account. */
  saveRunner(id: string | undefined, input: RunnerInput, accountId?: string): Promise<Runner>;
  createRun(organizerId: string, input: RunInput): Promise<StoreResult<Run>>;
  deleteRun(runId: string, runnerId: string): Promise<StoreResult<null>>;
  setParticipation(runId: string, runnerId: string, action: "join" | "leave"): Promise<StoreResult<Run>>;
  addMessage(runId: string, runnerId: string, text: string): Promise<StoreResult<Run>>;
  /** Sostituisce i dati dimostrativi (runner di esempio e uscite `demo-*`). */
  seed(db: Db): Promise<void>;

  /** Salva un link di accesso. `false` se per quell'email ne è stato chiesto uno da meno di `minIntervalMs`. */
  createLoginToken(email: string, tokenHash: string, expiresAt: Date, minIntervalMs: number): Promise<boolean>;
  /** Usa il link (una volta sola). Restituisce l'email, o null se scaduto/già usato/inesistente. */
  consumeLoginToken(tokenHash: string): Promise<string | null>;
  getOrCreateAccount(email: string): Promise<Account>;
  createSession(tokenHash: string, who: { accountId?: string; runnerId?: string }, expiresAt: Date): Promise<void>;
  getSession(tokenHash: string): Promise<SessionInfo | null>;
  deleteSession(tokenHash: string): Promise<void>;
  /** Elimina account, profilo, uscite organizzate, iscrizioni, messaggi e sessioni. */
  deleteAccount(accountId: string): Promise<void>;
  /** Vero se il runner esiste e non appartiene a nessun account (runner di esempio). */
  isDemoRunner(runnerId: string): Promise<boolean>;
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
