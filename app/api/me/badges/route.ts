import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { buildBadges } from "../../../../lib/badges";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** I miei badge: calcolati dalle uscite passate, dagli applausi e dagli inviti. */
export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const store = getStore();
  const [pastRuns, invited, state] = await Promise.all([store.pastRunsOf(who.runner.id), store.invitedCount(who.runner.id), store.getState()]);
  const cheersReceived = state.runners.find((r) => r.id === who.runner.id)?.cheersReceived ?? 0;
  return NextResponse.json(buildBadges({ runnerId: who.runner.id, pastRuns, cheersReceived, invited }));
}
