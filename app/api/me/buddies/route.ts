import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { buddiesOf } from "../../../../lib/buddies";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** I miei compagni di corsa: chi c'era con me più spesso (senza chi ho bloccato). */
export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const store = getStore();
  const [pastRuns, mod] = await Promise.all([store.pastRunsOf(who.runner.id), store.getModeration(who.runner.id)]);
  const blocked = new Set(mod.blocked);
  return NextResponse.json({ buddies: buddiesOf(pastRuns, who.runner.id).filter((b) => !blocked.has(b.runnerId)) });
}
