import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { validRunPhoto } from "../../../../../lib/groups";
import { respond, respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** Aggiunge una foto all'uscita (già ridotta nel telefono). Solo chi c'era, dopo la partenza. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { dataUrl?: unknown };
  if (!validRunPhoto(body.dataUrl)) return NextResponse.json({ error: "Immagine non valida o troppo grande." }, { status: 400 });
  return respondRun(await getStore().addRunPhoto(id, who.runner.id, body.dataUrl), who.runner.id);
}

/** Toglie una foto: chi l'ha messa, oppure chi organizza. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { photoId?: unknown };
  if (typeof body.photoId !== "string") return NextResponse.json({ error: "Foto non trovata." }, { status: 404 });
  return respond(await getStore().deleteRunPhoto(id, body.photoId, who.runner.id));
}
