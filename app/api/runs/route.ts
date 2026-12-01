import { NextResponse } from "next/server";
import { newId, updateDb } from "../../../lib/db";
import { validateRun } from "../../../lib/validate";
import type { Run } from "../../../lib/types";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRun(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  const result = updateDb((db) => {
    const organizer = db.runners.find((r) => r.id === body.organizerId);
    if (!organizer) return null;
    const run: Run = {
      id: newId("r"),
      ...v.value,
      organizerId: organizer.id,
      participants: [organizer.id],
      messages: [],
      createdAt: new Date().toISOString(),
    };
    db.runs.push(run);
    return run;
  });
  if (!result) return NextResponse.json({ error: "Crea prima il tuo profilo." }, { status: 400 });
  return NextResponse.json(result);
}
