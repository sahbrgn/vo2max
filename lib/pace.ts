/** Converte "5:30" (min:sec al km) in secondi. Restituisce null se non valido. */
export function parsePace(input: string): number | null {
  const m = /^\s*(\d{1,2})[:.'](\d{2})\s*$/.exec(input);
  if (!m) return null;
  const min = Number(m[1]);
  const sec = Number(m[2]);
  if (sec >= 60) return null;
  const total = min * 60 + sec;
  // Fuori da 2:30–12:00/km non è un ritmo di corsa plausibile.
  if (total < 150 || total > 720) return null;
  return total;
}

/** Converte secondi al km in "5:30". */
export function formatPace(seconds: number): string {
  const s = Math.round(seconds);
  const min = Math.floor(s / 60);
  const sec = s % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

export function formatPaceRange(min: number, max: number): string {
  return min === max ? `${formatPace(min)}/km` : `${formatPace(min)}–${formatPace(max)}/km`;
}

/** Durata stimata in minuti, usando il ritmo medio del gruppo. */
export function estimatedMinutes(distanceKm: number, paceMin: number, paceMax: number): number {
  return Math.round((distanceKm * (paceMin + paceMax)) / 2 / 60);
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}
