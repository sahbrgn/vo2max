import webpush from "web-push";
import type { PushPayload } from "./notify";
import type { Store } from "./store";
import type { PushSub } from "./types";

const PUBLIC = process.env.VAPID_PUBLIC_KEY;
const PRIVATE = process.env.VAPID_PRIVATE_KEY;
const SUBJECT = process.env.VAPID_SUBJECT || `mailto:${process.env.NEXT_PUBLIC_PRIVACY_EMAIL || "info@example.com"}`;

/** Le notifiche funzionano solo con le chiavi VAPID (vedi .env.example). */
export const pushEnabled = () => !!PUBLIC && !!PRIVATE;
export const vapidPublicKey = () => (pushEnabled() ? PUBLIC! : null);

/** Servizi push dei browser: non mandiamo richieste a indirizzi qualsiasi. */
const PUSH_HOSTS = [/\.googleapis\.com$/, /\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];

export function validSubscription(input: unknown): PushSub | null {
  const s = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  if (!s || typeof s.endpoint !== "string" || s.endpoint.length > 1000) return null;
  const p256dh = s.keys?.p256dh;
  const auth = s.keys?.auth;
  if (typeof p256dh !== "string" || typeof auth !== "string" || p256dh.length > 200 || auth.length > 100) return null;
  let url: URL;
  try {
    url = new URL(s.endpoint);
  } catch {
    return null;
  }
  const testHost = process.env.PUSH_TEST_HOST; // solo per i test automatici
  const allowed =
    (url.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(url.hostname))) || (!!testHost && url.host === testHost);
  return allowed ? { endpoint: s.endpoint, p256dh, auth } : null;
}

/** Invia una notifica a tutti i dispositivi indicati; toglie gli abbonamenti scaduti. */
export async function sendPush(store: Store, subs: PushSub[], payload: PushPayload): Promise<number> {
  if (!pushEnabled() || subs.length === 0) return 0;
  webpush.setVapidDetails(SUBJECT, PUBLIC!, PRIVATE!);
  const body = JSON.stringify(payload);
  const results = await Promise.allSettled(
    subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 12 * 3600 })),
  );
  let sent = 0;
  await Promise.all(
    results.map(async (r, i) => {
      if (r.status === "fulfilled") sent++;
      else {
        const code = (r.reason as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await store.deletePushSubscription(subs[i].endpoint);
        else console.error("Notifica non inviata:", code ?? r.reason);
      }
    }),
  );
  return sent;
}
