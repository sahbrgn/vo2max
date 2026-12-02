import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { validAvatar } from "../../../../lib/groups";
import { getStore } from "../../../../lib/store";

/** Carica la foto profilo (già ridotta nel telefono). */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { dataUrl?: unknown };
  if (!validAvatar(body.dataUrl))
    return NextResponse.json({ error: "Immagine non valida o troppo grande." }, { status: 400 });
  await getStore().setAvatar(who.runner.id, body.dataUrl);
  return NextResponse.json({ ok: true });
}

/** Rimuove la foto profilo. */
export async function DELETE() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  await getStore().setAvatar(who.runner.id, null);
  return NextResponse.json({ ok: true });
}
