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
  goalRace?: string;
  bio?: string;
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
  messages: Message[];
  createdAt: string;
}

export interface Db {
  runners: Runner[];
  runs: Run[];
}

export const RUN_TYPE_LABEL: Record<RunType, string> = {
  easy: "Corsa facile",
  lungo: "Lungo",
  medio: "Medio / ritmo gara",
  ripetute: "Ripetute",
};
