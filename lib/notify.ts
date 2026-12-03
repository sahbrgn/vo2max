import { getDream } from "./dreams";
import { distanceKm } from "./geo";
import { zoneRadiusKm } from "./groups";
import { getMeetingPoint, getNeighborhood } from "./milano";
import { romeDayAt, formatDayShort, formatTime } from "./time";
import type { NotifyPrefs, Run, Runner } from "./types";

export interface PushPayload {
  title: string;
  body: string;
  /** Pagina da aprire toccando la notifica. */
  url: string;
  /** Notifiche con lo stesso tag si sostituiscono. */
  tag: string;
}

export type NewRunReason = "zone" | "dream";

/** Il ritrovo è vicino alla zona di casa del runner (stesso raggio dei gruppi di zona). */
export function nearHome(runner: Runner, run: Run): boolean {
  const home = getNeighborhood(runner.neighborhood);
  const mp = getMeetingPoint(run.meetingPoint);
  return !!home && !!mp && distanceKm(home, mp) <= zoneRadiusKm(home);
}

/**
 * Chi avvisare di una nuova uscita, e perché. Il sogno vale più della zona.
 * Esclusi: chi organizza, chi è già iscritto, chi ha bloccato o è stato bloccato
 * dall'organizzatore, e (per le uscite solo donne) chi non può iscriversi.
 */
export function newRunAudience(
  run: Run,
  runners: Runner[],
  prefs: Map<string, NotifyPrefs>,
  excluded: Set<string>,
): Map<string, NewRunReason> {
  const out = new Map<string, NewRunReason>();
  for (const r of runners) {
    const p = prefs.get(r.id);
    if (!p || r.id === run.organizerId || run.participants.includes(r.id) || excluded.has(r.id)) continue;
    if (run.womenOnly && r.gender !== "donna") continue;
    if (p.dream && run.forRace && r.dreamId === run.forRace) out.set(r.id, "dream");
    else if (p.zone && nearHome(r, run)) out.set(r.id, "zone");
  }
  return out;
}

const where = (run: Run) => getMeetingPoint(run.meetingPoint)?.name ?? run.meetingPoint;
const when = (run: Run) => `${formatDayShort(run.startsAt)} ${formatTime(run.startsAt)}`;
const url = (run: Run) => `/uscite/${run.id}`;

export function newRunMessage(run: Run, reason: NewRunReason): PushPayload {
  const dream = getDream(run.forRace);
  return {
    title: reason === "dream" && dream ? `Nuova uscita verso ${dream.short}` : "Nuova uscita vicino a te",
    body: `${run.title} · ${when(run)} · ${where(run)}`,
    url: url(run),
    tag: `run-${run.id}`,
  };
}

export const reminderMessage = (run: Run): PushPayload => ({
  title: "Domani si corre",
  body: `${run.title} · ore ${formatTime(run.startsAt)} · ${where(run)}`,
  url: url(run),
  tag: `reminder-${run.id}`,
});

export const promotedMessage = (run: Run): PushPayload => ({
  title: "Si è liberato un posto: ci sei!",
  body: `${run.title} · ${when(run)}`,
  url: url(run),
  tag: `run-${run.id}`,
});

export const cancelledMessage = (run: Run): PushPayload => ({
  title: "Uscita annullata",
  body: `${run.title} · ${when(run)}`,
  url: "/",
  tag: `run-${run.id}`,
});

/** Finestra dei promemoria: tutto il giorno di domani, a Milano. */
export function reminderWindow(now = new Date()): { from: Date; to: Date } {
  return { from: romeDayAt(now, 1, 0), to: romeDayAt(now, 2, 0) };
}

/** "Com'è andata?": a chi era iscritto e non ha ancora detto se c'era. */
export const followupMessage = (run: Run): PushPayload => ({
  title: "Com'è andata?",
  body: `Conferma che c'eri a "${run.title}": i tuoi km contano per la tua zona.`,
  url: url(run),
  tag: `followup-${run.id}`,
});

/**
 * Finestra del promemoria dopo la corsa: uscite partite da 48 a 3 ore fa (così sono finite anche le più lunghe).
 * Il cron gira la mattina e la sera: le uscite del mattino ricevono il promemoria la sera stessa, quelle serali il mattino dopo.
 */
export function followupWindow(now = new Date()): { from: Date; to: Date } {
  return { from: new Date(now.getTime() - 48 * 3600_000), to: new Date(now.getTime() - 3 * 3600_000) };
}
