import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { REPORT_REASONS } from "../../../lib/groups";
import { respond } from "../../../lib/respond";
import { getStore } from "../../../lib/store";

/** Segnala un messaggio, un utente o un'uscita. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as {
    messageId?: unknown;
    runnerId?: unknown;
    runId?: unknown;
    reason?: unknown;
  };
  const reason = REPORT_REASONS.includes(String(body.reason)) ? String(body.reason) : "Altro";
  const store = getStore();
  if (typeof body.messageId === "string" && body.messageId)
    return respond(await store.reportMessage(body.messageId, who.runner.id, reason));
  if (typeof body.runnerId === "string" && body.runnerId)
    return respond(await store.reportContent("runner", body.runnerId, who.runner.id, reason));
  if (typeof body.runId === "string" && body.runId)
    return respond(await store.reportContent("run", body.runId, who.runner.id, reason));
  return NextResponse.json({ error: "Segnalazione non valida." }, { status: 400 });
}
