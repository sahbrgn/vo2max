import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";
import { validateRunner } from "../../../lib/validate";

/** Crea il profilo, o lo aggiorna se `id` esiste già. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRunner(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  const id = typeof body.id === "string" ? body.id : undefined;
  return NextResponse.json(await getStore().saveRunner(id, v.value));
}
