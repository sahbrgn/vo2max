import { randomUUID } from "node:crypto";
import type { Activity, ClubEvent, ClubRoute, Db, GroupDetail, GroupMessage, GroupSummary, NotifyPrefs, PushSub, Run, Runner } from "../types";
import { fromRome, romeParts } from "../time";
import type { RunInput, RunnerInput } from "../validate";
import type { ActivityInput } from "../activity";
import type { ClubRouteInput } from "../routes";
import type { EventInput } from "../events";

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
  notMember: () => fail("Unisciti al gruppo per scrivere nella chat.", 403),
  messageNotFound: () => fail("Messaggio non trovato.", 404),
  ownMessage: () => fail("Non puoi segnalare un tuo messaggio.", 400),
  selfBlock: () => fail("Non puoi bloccare te stesso.", 400),
  runnerNotFound: () => fail("Utente non trovato.", 404),
  womenOnly: () => fail("Questa uscita è riservata alle donne.", 403),
  womenOnlyCreate: () => fail("Le uscite solo donne possono crearle solo le runner che nel profilo hanno indicato \"donna\".", 403),
  blockedByOrganizer: () => fail("Non puoi partecipare a questa uscita.", 403),
  noSweeper: () => fail("Questa uscita non ha un chiudifila.", 400),
  sweeperTaken: () => fail("C'è già un chiudifila.", 409),
  ownContent: () => fail("Non puoi segnalare te stesso.", 400),
  notFull: () => fail("Ci sono ancora posti: iscriviti.", 400),
  notStarted: () => fail("Si può fare dopo la partenza dell'uscita.", 400),
  notThere: () => fail("Solo chi c'era può farlo.", 403),
  selfCheer: () => fail("Non puoi applaudire te stesso.", 400),
  tooManyPhotos: () => fail(`Puoi aggiungere al massimo ${MAX_PHOTOS_EACH} foto per uscita.`, 400),
  photoNotFound: () => fail("Foto non trovata.", 404),
  notPhotoOwner: () => fail("Puoi togliere solo le tue foto (o tutte, se organizzi).", 403),
  notJoined: () => fail("Non eri iscritto a questa uscita.", 403),
  joinFirst: () => fail("Iscriviti all'uscita per scegliere il gruppo.", 403),
  badPaceGroup: () => fail("Gruppo di ritmo non valido.", 400),
  homeClosed: () => fail("\"Sono a casa\" si segnala dopo la partenza, fino al giorno dopo.", 400),
  notEvening: () => fail("\"Sono a casa\" è per le uscite serali.", 400),
  selfVouch: () => fail("Non puoi garantire per te stesso.", 400),
  vouchNotThere: () => fail("Puoi garantire solo per chi ha corso con te, dopo aver confermato \"c'ero\".", 403),
  eventNotFound: () => fail("Evento non trovato.", 404),
  notEventOrganizer: () => fail("Solo chi ha creato l'evento può annullarlo.", 403),
  eventStarted: () => fail("L'evento è già iniziato.", 400),
  organizerLeaveEvent: () => fail("Hai creato tu l'evento: se non puoi esserci, annullalo.", 400),
  routeNotFound: () => fail("Percorso non trovato.", 404),
  notRouteAuthor: () => fail("Solo chi ha pubblicato il percorso può toglierlo.", 403),
  seriesNotFound: () => fail("Uscita fissa non trovata.", 404),
  cantReact: () => fail("Puoi reagire solo nelle chat in cui puoi scrivere.", 403),
  duplicateActivity: () => fail("Hai già caricato questa corsa.", 409),
  activityNotFound: () => fail("Corsa non trovata.", 404),
};

export { MAX_PHOTOS_EACH } from "./limits";
import { MAX_PHOTOS_EACH } from "./limits";

/** Un'uscita con foto e applausi: vale per chi c'era (iscritto alla partenza). */
export function wasThere(run: Run, runnerId: string): boolean {
  return run.participants.includes(runnerId);
}

/** Un messaggio segnalato da almeno questo numero di persone viene nascosto a tutti. */
export const REPORT_HIDE_THRESHOLD = 3;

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
  getRun(id: string): Promise<Run | null>;
  /** Crea l'uscita (con `repeatWeeks` anche le settimane successive, stessa serie). Restituisce la prima. */
  createRun(organizerId: string, input: RunInput): Promise<StoreResult<Run>>;
  /** Annulla l'uscita, o con "series" anche le successive della stessa serie. Restituisce le uscite annullate. */
  deleteRun(runId: string, runnerId: string, scope?: "one" | "series"): Promise<StoreResult<Run[]>>;
  /**
   * join / leave, oppure wait (lista d'attesa, solo se è al completo).
   * leave toglie anche dalla lista d'attesa; se esce un iscritto entra il primo in attesa.
   */
  setParticipation(runId: string, runnerId: string, action: Participation): Promise<StoreResult<Run>>;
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
  /** Elimina account, profilo, foto, uscite organizzate, iscrizioni, gruppi, messaggi, segnalazioni, blocchi e sessioni. */
  deleteAccount(accountId: string): Promise<void>;
  // --- Gruppi di zona, segnalazioni, blocchi, foto profilo ---

  /** Riassunto dei gruppi con almeno un membro o un messaggio. */
  listGroups(viewerId: string | null): Promise<GroupSummary[]>;
  /** Membri e messaggi di un gruppo. I messaggi solo se `viewerId` è membro, senza quelli degli utenti bloccati. */
  getGroup(zoneId: string, viewerId: string | null): Promise<GroupDetail>;
  setGroupMembership(zoneId: string, runnerId: string, action: "join" | "leave"): Promise<StoreResult<null>>;
  addGroupMessage(zoneId: string, runnerId: string, text: string): Promise<StoreResult<GroupMessage>>;
  /** Segnala un messaggio di un'uscita o di un gruppo (una volta per persona). */
  reportMessage(messageId: string, reporterId: string, reason: string): Promise<StoreResult<null>>;
  setBlock(blockerId: string, blockedId: string, block: boolean): Promise<StoreResult<null>>;
  /** Segnala un utente o un'uscita (una volta per persona). */
  reportContent(kind: "runner" | "run", targetId: string, reporterId: string, reason: string): Promise<StoreResult<null>>;
  /** Fare (o smettere di fare) da chiudifila in un'uscita "Nessuno resta indietro". */
  setSweeper(runId: string, runnerId: string, take: boolean): Promise<StoreResult<Run>>;
  /** Utenti bloccati e messaggi segnalati da questo runner, da nascondere solo a lui. */
  getModeration(runnerId: string): Promise<{ blocked: string[]; reported: string[] }>;
  setAvatar(runnerId: string, dataUrl: string | null): Promise<void>;
  getAvatar(runnerId: string): Promise<string | null>;

  /** Chi ha bloccato questo runner (solo per uso interno: non va mai mostrato). */
  blockedBy(runnerId: string): Promise<string[]>;

  // --- Notifiche push e promemoria ---

  savePushSubscription(runnerId: string, sub: PushSub): Promise<void>;
  deletePushSubscription(endpoint: string): Promise<void>;
  getNotifyPrefs(runnerId: string): Promise<NotifyPrefs & { devices: number }>;
  setNotifyPrefs(runnerId: string, prefs: NotifyPrefs): Promise<void>;
  /** Abbonamenti push (di tutti, o solo di questi runner), con le preferenze. */
  listPushTargets(runnerIds?: string[]): Promise<PushTarget[]>;
  /** Le uscite che partono tra `from` e `to` non ancora ricordate: le segna come ricordate. */
  takeReminders(from: Date, to: Date): Promise<Run[]>;

  // --- Fase 4: applausi, foto delle uscite, sfida del mese ---

  /** Applaude (o smette) un altro partecipante, dopo la partenza. */
  setCheer(runId: string, fromId: string, toId: string, on: boolean): Promise<StoreResult<Run>>;
  /** Aggiunge una foto (data URL JPEG già ridotto) a un'uscita partita. */
  addRunPhoto(runId: string, runnerId: string, dataUrl: string): Promise<StoreResult<Run>>;
  /** Toglie una foto: chi l'ha messa o chi organizza. */
  deleteRunPhoto(runId: string, photoId: string, runnerId: string): Promise<StoreResult<null>>;
  getRunPhoto(photoId: string): Promise<{ runId: string; data: string } | null>;
  /** Uscite partite tra `from` e `to` (senza chat né foto), per la sfida del mese. */
  runsBetween(from: Date, to: Date): Promise<Run[]>;

  // --- Tracking: "c'ero" e corse registrate ---

  /** Dopo la partenza, un iscritto conferma che c'era (o che non c'era). */
  setCheckin(runId: string, runnerId: string, present: boolean): Promise<StoreResult<Run>>;
  /**
   * Salva una corsa registrata. Se è partita vicino all'orario di un'uscita a cui ero iscritto,
   * la collega a quell'uscita e conferma il "c'ero".
   */
  addActivity(runnerId: string, input: ActivityInput): Promise<StoreResult<Activity>>;
  /** Le mie corse, dalla più recente. */
  listActivities(runnerId: string): Promise<Activity[]>;
  deleteActivity(runnerId: string, activityId: string): Promise<StoreResult<null>>;

  /** Mette o toglie una reazione (emoji) a un'uscita. Chiunque abbia un profilo, tranne chi l'organizzatore ha bloccato. */
  setReaction(runId: string, runnerId: string, emoji: string, on: boolean): Promise<StoreResult<Run>>;

  /** Reazione a un messaggio della chat di un'uscita (iscritti) o di un gruppo (membri). */
  setMessageReaction(messageId: string, runnerId: string, emoji: string, on: boolean): Promise<StoreResult<null>>;

  /** Un iscritto sceglie il suo sottogruppo di ritmo, prima della partenza. */
  setPaceGroup(runId: string, runnerId: string, pace: number): Promise<StoreResult<Run>>;

  // --- Fase 10: eventi del club e gare insieme ---

  createEvent(organizerId: string, input: EventInput): Promise<StoreResult<ClubEvent>>;
  getEvent(id: string): Promise<ClubEvent | null>;
  /** "Ci sono" / "Non ci sono più", prima dell'inizio. */
  setEventGoing(eventId: string, runnerId: string, going: boolean): Promise<StoreResult<ClubEvent>>;
  deleteEvent(eventId: string, runnerId: string): Promise<StoreResult<ClubEvent>>;
  /** "Ci vado" a una gara del catalogo, con la distanza (e il tempo obiettivo). */
  setRaceGoing(raceId: string, runnerId: string, going: boolean, distanceKm?: number, targetSec?: number): Promise<StoreResult<null>>;

  // --- Fase 9: "Sono a casa" e profilo verificato ---

  /** Uscita serale: un iscritto segnala che è arrivato a casa (e conferma il "c'ero" se manca). */
  setHome(runId: string, runnerId: string, home: boolean): Promise<StoreResult<Run>>;
  /** "Garantisco io": chi c'era garantisce per un altro iscritto della stessa uscita (una volta per persona). */
  setVouch(runId: string, fromId: string, toId: string, on: boolean): Promise<StoreResult<null>>;
  /** Per chi ho garantito. */
  vouchedBy(runnerId: string): Promise<string[]>;

  // --- Fase 8: percorsi del club ---

  /** Pubblica un percorso del club. */
  addClubRoute(runnerId: string, input: ClubRouteInput): Promise<StoreResult<ClubRoute>>;
  /** Tutti i percorsi, dal più recente. */
  listClubRoutes(): Promise<ClubRoute[]>;
  getClubRoute(id: string): Promise<ClubRoute | null>;
  /** Toglie un percorso (solo chi l'ha pubblicato): le uscite restano, senza percorso. */
  deleteClubRoute(id: string, runnerId: string): Promise<StoreResult<null>>;

  // --- Fase 6: promemoria dopo la corsa, inviti, badge ---

  /** Le uscite partite tra `from` e `to` non ancora "seguite" (promemoria del c'ero): le segna. */
  takeFollowups(from: Date, to: Date): Promise<Run[]>;
  /** Tutte le uscite già partite a cui il runner era iscritto (con c'ero, applausi, chiudifila), per i badge. */
  pastRunsOf(runnerId: string): Promise<Run[]>;
  /** Chi ha invitato questo runner (una volta sola, mai sé stesso). */
  setInvitedBy(runnerId: string, inviterId: string): Promise<void>;
  /** Quante persone ha portato nel club con il suo invito. */
  invitedCount(runnerId: string): Promise<number>;

  /** Vero se il runner esiste e non appartiene a nessun account (runner di esempio). */
  isDemoRunner(runnerId: string): Promise<boolean>;
}

export type Participation = "join" | "leave" | "wait";

export interface PushTarget {
  runnerId: string;
  sub: PushSub;
  prefs: NotifyPrefs;
}

/** Quante volte ripetere un'uscita settimanale: 0 = una volta sola. */
export const REPEAT_WEEKS = [0, 4, 8, 12] as const;

/** Le date di una serie settimanale, alla stessa ora di Milano (anche col cambio dell'ora legale). */
export function weeklyDates(startsAt: string, weeks: number): string[] {
  const p = romeParts(new Date(startsAt));
  return Array.from({ length: Math.max(1, weeks) }, (_, i) =>
    fromRome(p.year, p.month, p.day + i * 7, p.hour, p.minute).toISOString(),
  );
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
    dreamId: input.dreamId,
    goalRace: input.goalRace,
    gender: input.gender,
    bio: input.bio,
  };
}
