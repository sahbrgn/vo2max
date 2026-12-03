export type RunType = "easy" | "lungo" | "medio" | "ripetute";
export type Gender = "donna" | "uomo" | "altro";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Runner {
  id: string;
  name: string;
  /** Ritmo delle uscite facili, secondi al km. */
  easyPace: number;
  /** Ritmo gara maratona, secondi al km. */
  marathonPace: number;
  /** Id del quartiere di riferimento (vedi lib/milano.ts). */
  neighborhood: string;
  /** Il mio sogno, se scelto dal catalogo (lib/dreams.ts). */
  dreamId?: string;
  /** Il mio sogno come testo: il nome dal catalogo o quello scritto a mano. */
  goalRace?: string;
  bio?: string;
  /** Facoltativo, serve solo per le uscite "solo donne": non viene mai mostrato agli altri. */
  gender?: Gender;
  /** Presente se il runner ha una foto profilo: cambia a ogni nuova foto (per la cache). */
  avatarVersion?: string;
  /** Applausi ricevuti in tutte le uscite. */
  cheersReceived?: number;
  /** Quanti runner, dopo aver corso insieme, garantiscono per lui/lei. */
  vouches?: number;
  createdAt: string;
}

export interface Message {
  id: string;
  authorId: string;
  text: string;
  at: string;
  /** Reazioni (emoji), come su Slack. */
  reactions?: Reaction[];
}

export interface Run {
  id: string;
  title: string;
  type: RunType;
  /** Data e ora di partenza, ISO 8601. */
  startsAt: string;
  /** Id del punto di ritrovo (vedi lib/milano.ts). */
  meetingPoint: string;
  distanceKm: number;
  /** Ritmo più veloce del gruppo, secondi al km. */
  paceMin: number;
  /** Ritmo più lento del gruppo, secondi al km. */
  paceMax: number;
  maxParticipants: number;
  organizerId: string;
  participants: string[];
  description?: string;
  /** Uscita di preparazione per questo sogno del catalogo. */
  forRace?: string;
  /** Solo donne: possono iscriversi solo le runner che nel profilo hanno indicato "donna". */
  womenOnly?: boolean;
  /** Adatta a chi ha appena iniziato. */
  beginner?: boolean;
  /** Badge "Nessuno resta indietro": il gruppo aspetta tutti, con un chiudifila. */
  noDrop?: boolean;
  /** Chi fa da chiudifila (uno dei partecipanti). */
  sweeperId?: string;
  /** Punto di ritrovo esatto: lo ricevono solo gli iscritti. */
  meetingDetail?: string;
  /** Lista d'attesa, in ordine: se si libera un posto entra il primo. */
  waitlist?: string[];
  /** Uscite ripetute ogni settimana: hanno tutte lo stesso id di serie. */
  seriesId?: string;
  /** Vero quando c'è un punto esatto ma chi guarda non è iscritto. */
  hasMeetingDetail?: boolean;
  /** Applausi tra chi c'era, dopo la partenza: `from` applaude `to`. */
  cheers?: Cheer[];
  /** Foto dell'uscita (solo i dati, l'immagine si scarica a parte). Le vede solo chi c'era. */
  photos?: RunPhoto[];
  /** Quante foto ha l'uscita, per chi non c'era e non le vede. */
  photoCount?: number;
  /** Dopo la partenza, gli iscritti confermano se c'erano. Nella sfida contano solo i "c'ero". */
  checkins?: Checkin[];
  /** Reazioni (emoji) di chiunque, come su Slack. */
  reactions?: Reaction[];
  /** Uscite serali: chi ha segnalato "Sono a casa" (lo vedono solo gli iscritti). */
  homeSafe?: string[];
  /** Percorso del club su cui si corre (vedi /percorsi). */
  routeId?: string;
  /** Sottogruppi per ritmo (secondi al km, dal più veloce): stesso ritrovo, gruppi diversi. */
  paceGroups?: number[];
  /** Il gruppo scelto da ogni iscritto. Chi non sceglie va nel gruppo più vicino al suo ritmo. */
  paceChoices?: PaceChoice[];
  messages: Message[];
  createdAt: string;
}

/** "Incoraggia": un applauso a chi c'era. */
export interface Cheer {
  from: string;
  to: string;
}

/** Un runner del club che va a una gara (del catalogo), con la distanza scelta. */
export interface RaceGoer {
  raceId: string;
  runnerId: string;
  distanceKm: number;
  /** Tempo obiettivo in secondi, se l'ha scritto. */
  targetSec?: number;
}

export type EventKind = "gara" | "social" | "speciale";

/** Un evento del club: andare insieme a una gara, un aperitivo, un allenamento speciale. */
export interface ClubEvent {
  id: string;
  kind: EventKind;
  title: string;
  startsAt: string;
  /** Dove ci si trova, scritto a mano (es. "Davanti all'Arco della Pace"). */
  place: string;
  description?: string;
  organizerId: string;
  /** La gara del catalogo, per gli eventi "gara". */
  raceId?: string;
  /** Chi ci va (l'organizzatore sempre per primo). */
  goers: string[];
  createdAt: string;
}

export const EVENT_KIND_LABEL: Record<EventKind, string> = {
  gara: "Gara insieme",
  social: "Ritrovo",
  speciale: "Allenamento speciale",
};

/** "Garantisco io": `from` ha corso con `to` nell'uscita `runId` e garantisce per lui/lei. */
export interface Vouch {
  from: string;
  to: string;
  runId: string;
}

/** Il sottogruppo di ritmo scelto da un iscritto. */
export interface PaceChoice {
  runnerId: string;
  pace: number;
}

/** Una reazione e chi l'ha messa. */
export interface Reaction {
  emoji: string;
  by: string[];
}

/** "C'ero" (present) o "Non c'ero", detto da un iscritto dopo la partenza. */
export interface Checkin {
  runnerId: string;
  present: boolean;
}

/** Da dove arriva una corsa registrata. Garmin e Strava: pronti per quando ci daranno l'accesso. */
export type ActivitySource = "gpx" | "tcx" | "fit" | "garmin" | "strava";

/** Una corsa registrata con l'orologio o il telefono. La vede solo chi l'ha corsa. */
export interface Activity {
  id: string;
  runnerId: string;
  source: ActivitySource;
  /** Id della corsa sul servizio esterno (Garmin, Strava), per non importarla due volte. */
  externalId?: string;
  startedAt: string;
  distanceKm: number;
  /** Tempo in movimento, secondi. */
  durationSec: number;
  elevationGain?: number;
  /** Percorso semplificato [lat, lon], senza inizio e fine. */
  route: [number, number][];
  /** L'uscita di gruppo a cui appartiene, se c'è. */
  runId?: string;
  createdAt: string;
}

/** Un percorso del club: pubblicato da un runner partendo da una sua corsa (senza inizio e fine). */
export interface ClubRoute {
  id: string;
  name: string;
  authorId: string;
  /** Il ritrovo più vicino alla partenza. */
  meetingPoint: string;
  distanceKm: number;
  elevationGain?: number;
  /** Punti [lat, lon], semplificati. */
  route: [number, number][];
  createdAt: string;
}

export interface RunPhoto {
  id: string;
  authorId: string;
  at: string;
}

/** Preferenze delle notifiche push (la lista d'attesa e gli annullamenti arrivano sempre). */
export interface NotifyPrefs {
  /** Nuove uscite vicino alla mia zona. */
  zone: boolean;
  /** Nuove uscite di preparazione per il mio sogno. */
  dream: boolean;
  /** Promemoria il giorno prima delle mie uscite e, dopo, "Com'è andata?". */
  reminder: boolean;
}

export const DEFAULT_NOTIFY: NotifyPrefs = { zone: true, dream: true, reminder: true };

export interface PushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface Db {
  runners: Runner[];
  runs: Run[];
  /** Solo nei dati dimostrativi: messaggi di esempio nei gruppi di zona. */
  groupMessages?: GroupMessage[];
  /** Solo nei dati dimostrativi: percorsi del club di esempio. */
  clubRoutes?: ClubRoute[];
  /** Solo nei dati dimostrativi: chi garantisce per chi. */
  vouches?: Vouch[];
  /** Eventi del club (in programma e dell'ultima settimana). */
  events?: ClubEvent[];
  /** Chi del club va a quale gara. */
  raceGoers?: RaceGoer[];
}

/** Messaggio nella chat di un gruppo di zona. */
export interface GroupMessage {
  id: string;
  zoneId: string;
  authorId: string;
  text: string;
  at: string;
  reactions?: Reaction[];
}

/** Riassunto di un gruppo per l'elenco (le zone senza attività non compaiono). */
export interface GroupSummary {
  zoneId: string;
  members: number;
  isMember: boolean;
  lastMessage?: { authorId: string; text: string; at: string };
}

/** Un gruppo aperto: i messaggi arrivano solo a chi ne fa parte. */
export interface GroupDetail {
  zoneId: string;
  members: number;
  isMember: boolean;
  /** Alcuni membri, per gli avatar in testata. */
  sampleMembers: string[];
  messages: GroupMessage[];
}

export const RUN_TYPE_LABEL: Record<RunType, string> = {
  easy: "Corsa facile",
  lungo: "Lungo",
  medio: "Medio / ritmo gara",
  ripetute: "Ripetute",
};
