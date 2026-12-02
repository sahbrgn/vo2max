import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { respond } from "../../../lib/respond";
import { getStore } from "../../../lib/store";

/** Blocca o sblocca un utente: i suoi messaggi spariscono per chi lo ha bloccato. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: unknown; action?: unknown };
  if (typeof body.runnerId !== "string") return NextResponse.json({ error: "Utente non valido." }, { status: 400 });
  return respond(await getStore().setBlock(who.runner.id, body.runnerId, body.action !== "unblock"));
}
