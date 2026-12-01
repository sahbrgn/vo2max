import { NextResponse } from "next/server";
import {
  LOGIN_RESEND_MS,
  LOGIN_TOKEN_MINUTES,
  appUrl,
  hashToken,
  newToken,
  normalizeEmail,
  safeNext,
} from "../../../../lib/auth";
import { sendLoginEmail } from "../../../../lib/email";
import { getStore } from "../../../../lib/store";

/** Invia il link di accesso. La risposta è la stessa che l'email sia nuova o già registrata. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: unknown; next?: unknown };
  const email = normalizeEmail(body.email);
  if (!email) return NextResponse.json({ error: "Inserisci un indirizzo email valido." }, { status: 400 });

  const token = newToken();
  const expires = new Date(Date.now() + LOGIN_TOKEN_MINUTES * 60_000);
  const created = await getStore().createLoginToken(email, hashToken(token), expires, LOGIN_RESEND_MS);
  if (!created)
    return NextResponse.json(
      { error: "Ti abbiamo appena inviato un link: controlla la posta (anche lo spam) o riprova tra un minuto." },
      { status: 429 },
    );

  const params = new URLSearchParams({ token });
  const next = safeNext(body.next);
  if (next !== "/") params.set("next", next);
  const result = await sendLoginEmail(email, `${appUrl(req)}/accedi?${params}`);

  if (result.sent) return NextResponse.json({ ok: true });
  if (result.devLink) return NextResponse.json({ ok: true, devLink: result.devLink });
  return NextResponse.json({ error: result.error }, { status: 500 });
}
