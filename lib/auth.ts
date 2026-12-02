import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getStore } from "./store";
import type { Account } from "./store/types";
import type { Runner } from "./types";

// Nome storico, lasciato invariato: cambiarlo disconnetterebbe tutti gli utenti.
export const SESSION_COOKIE = "vo2max_session";
export const SESSION_DAYS = 60;
export const LOGIN_TOKEN_MINUTES = 20;
/** Un nuovo link per la stessa email al massimo ogni 60 secondi. */
export const LOGIN_RESEND_MS = 60_000;

/** I runner di esempio sono selezionabili in sviluppo, e online solo se richiesto esplicitamente. */
export const DEMO_PROFILES_ENABLED =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_PROFILES === "on";

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function normalizeEmail(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

export interface Current {
  account: Account | null;
  runner: Runner | null;
  /** Sessione con un runner di esempio, senza account. */
  demo: boolean;
}

/** Chi sta facendo la richiesta, dal cookie di sessione. */
export async function getCurrent(): Promise<Current | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const store = getStore();
  const session = await store.getSession(hashToken(token));
  if (!session) return null;
  const runner = session.runnerId ? await store.getRunner(session.runnerId) : null;
  return { account: session.account, runner, demo: !session.account };
}

/** Il runner della sessione, oppure la risposta d'errore da restituire. */
export async function requireRunner(): Promise<{ runner: Runner } | { response: NextResponse }> {
  const current = await getCurrent();
  if (!current) return { response: NextResponse.json({ error: "Accedi per continuare." }, { status: 401 }) };
  if (!current.runner) return { response: NextResponse.json({ error: "Crea prima il tuo profilo." }, { status: 400 }) };
  return { runner: current.runner };
}

/** Apre una sessione e imposta il cookie sulla risposta. */
export async function startSession(res: NextResponse, who: { accountId?: string; runnerId?: string }) {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await getStore().createSession(hashToken(token), who, expires);
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
  return res;
}

export async function endSession(res: NextResponse) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await getStore().deleteSession(hashToken(token));
  res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

/** Indirizzo pubblico dell'app, per i link nelle email. */
export function appUrl(req: Request): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  return configured || new URL(req.url).origin;
}

/** Percorso interno a cui tornare dopo l'accesso (mai un sito esterno). */
export function safeNext(input: unknown): string {
  return typeof input === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(input) ? input : "/";
}
