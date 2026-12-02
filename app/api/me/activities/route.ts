import { NextResponse } from "next/server";
import { validateActivity } from "../../../../lib/activity";
import { requireRunner } from "../../../../lib/auth";
import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** Le mie corse registrate: le vedo solo io. */
export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return NextResponse.json(await getStore().listActivities(who.runner.id));
}

/** Salva una corsa letta dal file nel telefono (arriva solo il riassunto, non il file). */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const valid = validateActivity(body);
  if (!valid.ok) return NextResponse.json({ error: valid.error }, { status: 400 });
  return respond(await getStore().addActivity(who.runner.id, valid.value));
}
