import { NextResponse } from "next/server";
import { newId, updateDb } from "../../../lib/db";
import { validateRunner } from "../../../lib/validate";
import type { Runner } from "../../../lib/types";

/** Crea il profilo, o lo aggiorna se `id` esiste già. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRunner(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  const runner = updateDb((db) => {
    const existing = typeof body.id === "string" ? db.runners.find((r) => r.id === body.id) : undefined;
    if (existing) {
      Object.assign(existing, v.value);
      return existing;
    }
    const created: Runner = { id: newId("u"), ...v.value, createdAt: new Date().toISOString() };
    db.runners.push(created);
    return created;
  });
  return NextResponse.json(runner);
}
