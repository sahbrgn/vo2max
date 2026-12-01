import { NextResponse } from "next/server";
import { updateDb } from "../../../../lib/db";

/** L'organizzatore annulla l'uscita. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string };
  const outcome = updateDb((db) => {
    const run = db.runs.find((r) => r.id === id);
    if (!run) return "not-found" as const;
    if (run.organizerId !== body.runnerId) return "forbidden" as const;
    db.runs = db.runs.filter((r) => r.id !== id);
    return "ok" as const;
  });
  if (outcome === "not-found") return NextResponse.json({ error: "Uscita non trovata." }, { status: 404 });
  if (outcome === "forbidden")
    return NextResponse.json({ error: "Solo chi ha organizzato l'uscita può annullarla." }, { status: 403 });
  return NextResponse.json({ ok: true });
}
