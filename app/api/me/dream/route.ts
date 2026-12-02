import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { getDream } from "../../../../lib/dreams";
import { getStore } from "../../../../lib/store";

/** Imposta (o toglie) il sogno con un tocco, dalla pagina Gare. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { dreamId?: unknown };
  const dream = body.dreamId ? getDream(String(body.dreamId)) : undefined;
  if (body.dreamId && !dream) return NextResponse.json({ error: "Sogno non valido." }, { status: 400 });
  const r = who.runner;
  const saved = await getStore().saveRunner(r.id, {
    name: r.name,
    easyPace: r.easyPace,
    marathonPace: r.marathonPace,
    neighborhood: r.neighborhood,
    bio: r.bio,
    gender: r.gender,
    dreamId: dream?.id,
    goalRace: dream?.name,
  });
  return NextResponse.json(saved);
}
