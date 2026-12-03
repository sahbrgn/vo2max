import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { validateEvent } from "../../../lib/events";
import { respond } from "../../../lib/respond";
import { getStore } from "../../../lib/store";

/** Crea un evento del club. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const input = validateEvent(body);
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  return respond(await getStore().createEvent(who.runner.id, input.value));
}
