import { NextResponse } from "next/server";
import { hashToken, startSession } from "../../../../lib/auth";
import { getStore } from "../../../../lib/store";

/** Usa il link di accesso (POST, così le anteprime dei programmi di posta non lo consumano). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: unknown };
  if (typeof body.token !== "string" || body.token.length < 20)
    return NextResponse.json({ error: "Link non valido." }, { status: 400 });

  const store = getStore();
  const email = await store.consumeLoginToken(hashToken(body.token));
  if (!email)
    return NextResponse.json(
      { error: "Il link è scaduto o è già stato usato. Chiedine uno nuovo." },
      { status: 400 },
    );
  const account = await store.getOrCreateAccount(email);
  return startSession(NextResponse.json({ ok: true, hasProfile: !!account.runnerId }), { accountId: account.id });
}
