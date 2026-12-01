import { NextResponse } from "next/server";
import { DEMO_PROFILES_ENABLED, startSession } from "../../../../lib/auth";
import { getStore } from "../../../../lib/store";

/** Entra come un runner di esempio (solo in sviluppo o con NEXT_PUBLIC_DEMO_PROFILES=on). */
export async function POST(req: Request) {
  if (!DEMO_PROFILES_ENABLED) return NextResponse.json({ error: "Non disponibile." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { runnerId?: unknown };
  const runnerId = String(body.runnerId ?? "");
  // Solo runner senza account: non si può mai entrare nel profilo di una persona reale.
  if (!(await getStore().isDemoRunner(runnerId)))
    return NextResponse.json({ error: "Runner di esempio non trovato." }, { status: 404 });
  return startSession(NextResponse.json({ ok: true }), { runnerId });
}
