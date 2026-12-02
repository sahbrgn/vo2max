import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { REPORT_REASONS } from "../../../lib/groups";
import { respond } from "../../../lib/respond";
import { getStore } from "../../../lib/store";

/** Segnala un messaggio (chat di un'uscita o di un gruppo). */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { messageId?: unknown; reason?: unknown };
  const reason = REPORT_REASONS.includes(String(body.reason)) ? String(body.reason) : "Altro";
  if (typeof body.messageId !== "string" || !body.messageId)
    return NextResponse.json({ error: "Messaggio non valido." }, { status: 400 });
  return respond(await getStore().reportMessage(body.messageId, who.runner.id, reason));
}
