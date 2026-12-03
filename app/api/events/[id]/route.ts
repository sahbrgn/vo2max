import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const event = await getStore().getEvent(id);
  return event ? NextResponse.json(event) : NextResponse.json({ error: "Evento non trovato." }, { status: 404 });
}

/** Annulla l'evento (solo chi l'ha creato). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return respond(await getStore().deleteEvent(id, who.runner.id));
}
