import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const route = await getStore().getClubRoute(id);
  return route ? NextResponse.json(route) : NextResponse.json({ error: "Percorso non trovato." }, { status: 404 });
}

/** Tolgo un percorso che ho pubblicato. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return respond(await getStore().deleteClubRoute(id, who.runner.id));
}
