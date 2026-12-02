import { cancelledMessage, newRunAudience, newRunMessage, promotedMessage, reminderMessage, reminderWindow } from "./notify";
import { pushEnabled, sendPush } from "./push";
import type { Store } from "./store";
import type { NotifyPrefs, Run } from "./types";

/** Avvisa chi ha lo stesso sogno o abita vicino al ritrovo. */
export async function notifyNewRun(store: Store, run: Run) {
  if (!pushEnabled()) return;
  const targets = await store.listPushTargets();
  if (!targets.length) return;
  const [state, organizerMod, blockers] = await Promise.all([
    store.getState(),
    store.getModeration(run.organizerId),
    store.blockedBy(run.organizerId),
  ]);
  const prefs = new Map<string, NotifyPrefs>(targets.map((t) => [t.runnerId, t.prefs]));
  const audience = newRunAudience(run, state.runners, prefs, new Set([...organizerMod.blocked, ...blockers]));
  for (const reason of ["dream", "zone"] as const) {
    const subs = targets.filter((t) => audience.get(t.runnerId) === reason).map((t) => t.sub);
    await sendPush(store, subs, newRunMessage(run, reason));
  }
}

export async function notifyPromoted(store: Store, run: Run, runnerId: string) {
  if (!pushEnabled()) return;
  const targets = await store.listPushTargets([runnerId]);
  await sendPush(store, targets.map((t) => t.sub), promotedMessage(run));
}

/** Avvisa iscritti e persone in lista d'attesa (tranne chi ha annullato). */
export async function notifyCancelled(store: Store, runs: Run[], organizerId: string) {
  if (!pushEnabled()) return;
  for (const run of runs) {
    const ids = [...run.participants, ...(run.waitlist ?? [])].filter((id) => id !== organizerId);
    const targets = await store.listPushTargets(ids);
    await sendPush(store, targets.map((t) => t.sub), cancelledMessage(run));
  }
}

/** Promemoria per le uscite di domani, a chi è iscritto e li vuole. Una volta sola per uscita. */
export async function sendReminders(store: Store, now = new Date()): Promise<{ runs: number; sent: number }> {
  if (!pushEnabled()) return { runs: 0, sent: 0 };
  const { from, to } = reminderWindow(now);
  const runs = await store.takeReminders(from, to);
  let sent = 0;
  for (const run of runs) {
    const targets = (await store.listPushTargets(run.participants)).filter((t) => t.prefs.reminder);
    sent += await sendPush(store, targets.map((t) => t.sub), reminderMessage(run));
  }
  return { runs: runs.length, sent };
}
