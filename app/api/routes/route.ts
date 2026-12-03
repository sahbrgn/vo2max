import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { respond } from "../../../lib/respond";
import { routeFromActivity } from "../../../lib/routes";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** I percorsi del club. */
export async function GET() {
  return NextResponse.json(await getStore().listClubRoutes());
}

/** Pubblico come percorso del club una mia corsa registrata. */
export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { activityId?: unknown; name?: unknown };
  const store = getStore();
  const activity = (await store.listActivities(who.runner.id)).find((a) => a.id === body.activityId);
  if (!activity) return NextResponse.json({ error: "Corsa non trovata." }, { status: 404 });
  const input = routeFromActivity(activity, body.name);
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 });
  return respond(await store.addClubRoute(who.runner.id, input.value));
}
