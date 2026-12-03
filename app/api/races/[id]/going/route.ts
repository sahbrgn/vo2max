import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { getDream } from "../../../../../lib/dreams";
import { parseTarget } from "../../../../../lib/events";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** "Ci vado" a una gara del catalogo: distanza e, se vuoi, tempo obiettivo. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const race = getDream(id);
  if (race?.kind !== "gara") return NextResponse.json({ error: "Gara non trovata." }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { going?: unknown; distanceKm?: unknown; target?: unknown };
  if (body.going === false) return respond(await getStore().setRaceGoing(id, who.runner.id, false));
  const km = Number(body.distanceKm);
  if (!(race.distances ?? [race.distanceKm]).includes(km)) return NextResponse.json({ error: "Scegli una distanza della gara." }, { status: 400 });
  const target = parseTarget(body.target);
  if (target === null) return NextResponse.json({ error: "Tempo obiettivo non valido: scrivilo come 1:45 o 45:30." }, { status: 400 });
  return respond(await getStore().setRaceGoing(id, who.runner.id, true, km, target));
}
