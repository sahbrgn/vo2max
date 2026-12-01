import { NextResponse } from "next/server";
import { newId, updateDb } from "../../../../../lib/db";
import type { Run } from "../../../../../lib/types";

type Outcome = { run: Run } | { error: string; status: number };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string; text?: string };
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
  if (!text) return NextResponse.json({ error: "Messaggio vuoto." }, { status: 400 });

  const outcome = updateDb((db): Outcome => {
    const run = db.runs.find((r) => r.id === id);
    if (!run) return { error: "Uscita non trovata.", status: 404 };
    if (!body.runnerId || !run.participants.includes(body.runnerId))
      return { error: "Iscriviti all'uscita per scrivere nella chat.", status: 403 };
    run.messages.push({ id: newId("m"), authorId: body.runnerId, text, at: new Date().toISOString() });
    return { run };
  });

  if ("error" in outcome) return NextResponse.json({ error: outcome.error }, { status: outcome.status });
  return NextResponse.json(outcome.run);
}
