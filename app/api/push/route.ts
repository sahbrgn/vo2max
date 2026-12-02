import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { validSubscription, vapidPublicKey } from "../../../lib/push";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** La chiave pubblica per abbonarsi (null se le notifiche non sono configurate). */
export async function GET() {
  return NextResponse.json({ publicKey: vapidPublicKey() });
}

/** Salva l'abbonamento push di questo dispositivo. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  if (!vapidPublicKey()) return NextResponse.json({ error: "Notifiche non disponibili." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { subscription?: unknown };
  const sub = validSubscription(body.subscription);
  if (!sub) return NextResponse.json({ error: "Abbonamento non valido." }, { status: 400 });
  await getStore().savePushSubscription(who.runner.id, sub);
  return NextResponse.json({ ok: true });
}

/** Disattiva le notifiche su questo dispositivo. */
export async function DELETE(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { endpoint?: unknown };
  if (typeof body.endpoint === "string") {
    const mine = await getStore().listPushTargets([who.runner.id]);
    if (mine.some((t) => t.sub.endpoint === body.endpoint)) await getStore().deletePushSubscription(body.endpoint);
  }
  return NextResponse.json({ ok: true });
}
