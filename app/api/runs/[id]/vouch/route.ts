import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** "Garantisco io" per chi ha corso con me in questa uscita. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { to?: unknown; on?: unknown };
  if (typeof body.to !== "string") return NextResponse.json({ error: "Runner non valido." }, { status: 400 });
  return respond(await getStore().setVouch(id, who.runner.id, body.to, body.on !== false));
}
