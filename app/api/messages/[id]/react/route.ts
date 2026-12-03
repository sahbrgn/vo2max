import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { validReaction } from "../../../../../lib/reactions";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** Mette o toglie una reazione a un messaggio (chat di un'uscita o di un gruppo). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { emoji?: unknown; on?: unknown };
  if (!validReaction(body.emoji)) return NextResponse.json({ error: "Reazione non valida." }, { status: 400 });
  return respond(await getStore().setMessageReaction(id, who.runner.id, body.emoji, body.on !== false));
}
