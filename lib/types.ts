export type RunType = "easy" | "lungo" | "medio" | "ripetute";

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
  /** Presente se il runner ha una foto profilo: cambia a ogni nuova foto (per la cache). */
  avatarVersion?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  authorId: string;
  text: string;
  at: string;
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
  messages: Message[];
  createdAt: string;
}

export interface Db {
  runners: Runner[];
  runs: Run[];
  /** Solo nei dati dimostrativi: messaggi di esempio nei gruppi di zona. */
  groupMessages?: GroupMessage[];
}

/** Messaggio nella chat di un gruppo di zona. */
export interface GroupMessage {
  id: string;
  zoneId: string;
  authorId: string;
  text: string;
  at: string;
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
