import { NextResponse } from "next/server";
import { after } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { notifyPromoted } from "../../../../../lib/notifications";
import { getStore } from "../../../../../lib/store";

/**
 * Uscita fissa: mi iscrivo a tutte le prossime date (o mi tolgo da tutte).
 * Le date al completo restano fuori: lì ci si mette in lista d'attesa a mano.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  const leave = body.action === "leave";
  const store = getStore();
  const now = new Date();
  const runs = (await store.getState()).runs
    .filter((r) => r.seriesId === id && new Date(r.startsAt) > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!runs.length) return NextResponse.json({ error: "Uscita fissa non trovata." }, { status: 404 });
  let done = 0;
  let full = 0;
  let error: string | null = null;
  for (const run of runs) {
    const isIn = run.participants.includes(who.runner.id);
    if (leave ? !isIn && !(run.waitlist ?? []).includes(who.runner.id) : isIn) continue;
    const res = await store.setParticipation(run.id, who.runner.id, leave ? "leave" : "join");
    if (res.ok) {
      done++;
      const promoted = leave ? res.value.participants.find((p) => !run.participants.includes(p)) : undefined;
      if (promoted) after(() => notifyPromoted(store, res.value, promoted));
    } else if (res.status === 409) full++;
    else error ??= res.error;
  }
  if (!done && error) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json({ done, full });
}
