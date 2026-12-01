import { NextResponse } from "next/server";
import { updateDb } from "../../../../../lib/db";
import type { Run } from "../../../../../lib/types";

type Outcome = { run: Run } | { error: string; status: number };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string; action?: "join" | "leave" };

  const outcome = updateDb((db): Outcome => {
    const run = db.runs.find((r) => r.id === id);
    if (!run) return { error: "Uscita non trovata.", status: 404 };
    if (!db.runners.some((r) => r.id === body.runnerId))
      return { error: "Crea prima il tuo profilo.", status: 400 };
    const runnerId = body.runnerId!;
    if (new Date(run.startsAt) < new Date()) return { error: "L'uscita è già partita.", status: 400 };

    if (body.action === "leave") {
      if (run.organizerId === runnerId)
        return { error: "Sei l'organizzatore: se non puoi esserci, annulla l'uscita.", status: 400 };
      run.participants = run.participants.filter((p) => p !== runnerId);
      return { run };
    }
    if (run.participants.includes(runnerId)) return { run };
    if (run.participants.length >= run.maxParticipants) return { error: "L'uscita è al completo.", status: 409 };
    run.participants.push(runnerId);
    return { run };
  });

  if ("error" in outcome) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  return NextResponse.json(outcome.run);
}
