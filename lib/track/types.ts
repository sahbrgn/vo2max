/** Un punto della traccia: posizione (se c'è il GPS), ora e distanza misurata dall'orologio. */
export interface TrackPoint {
  lat?: number;
  lon?: number;
  /** Millisecondi dal 1970. */
  t?: number;
  /** Metri dall'inizio, se l'orologio li registra. */
  d?: number;
  /** Altitudine in metri. */
  ele?: number;
}

/** Quello che si legge da un file GPX, TCX o FIT, prima del riassunto. */
export interface Track {
  points: TrackPoint[];
  /** Totali scritti dall'orologio, quando ci sono: più affidabili del calcolo sui punti. */
  startMs?: number;
  distanceM?: number;
  timerSec?: number;
  ascentM?: number;
  /** Sport dichiarato dal file, se c'è ("running", "cycling", ...). */
  sport?: string;
}

export class TrackError extends Error {}
