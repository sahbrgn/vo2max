import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { buildStats, sessionsOf } from "../../../../lib/stats";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** Le mie statistiche: corse registrate e uscite di gruppo con "c'ero". Le vedo solo io. */
export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const store = getStore();
  const [activities, pastRuns] = await Promise.all([store.listActivities(who.runner.id), store.pastRunsOf(who.runner.id)]);
  return NextResponse.json(buildStats(sessionsOf(activities, pastRuns, who.runner.id)));
}
