import { romeParts } from "./time";
import type { Run, Runner } from "./types";

/** "Sono a casa" si può segnalare fino a un giorno dopo la partenza. */
export const HOME_WINDOW_MS = 24 * 3600_000;

/** Conferme che servono per il profilo verificato. */
export const VERIFY_THRESHOLD = 2;

/** Uscita serale (o col buio): dalle 18, prima delle 7, o da novembre a febbraio dalle 16:30. */
export function isEveningRun(run: Pick<Run, "startsAt">): boolean {
  const p = romeParts(new Date(run.startsAt));
  const minutes = p.hour * 60 + p.minute;
  const winter = p.month >= 11 || p.month <= 2;
  return minutes >= 18 * 60 || minutes < 7 * 60 || (winter && minutes >= 16 * 60 + 30);
}

/** Si può ancora segnalare "Sono a casa". */
export function homeWindowOpen(run: Pick<Run, "startsAt">, now = new Date()): boolean {
  const t = new Date(run.startsAt).getTime();
  return now.getTime() >= t && now.getTime() <= t + HOME_WINDOW_MS;
}

export const isVerified = (runner: Pick<Runner, "vouches"> | undefined | null) => (runner?.vouches ?? 0) >= VERIFY_THRESHOLD;
