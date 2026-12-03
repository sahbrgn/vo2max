import { NextResponse } from "next/server";
import { presentIds } from "../../../../lib/activity";
import { requireRunner } from "../../../../lib/auth";
import { cardActive } from "../../../../lib/shops";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** La mia tessera: da quando sono nel club e l'ultima uscita con "c'ero". */
export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const past = await getStore().pastRunsOf(who.runner.id);
  const last = past
    .filter((r) => presentIds(r).has(who.runner.id))
    .map((r) => r.startsAt)
    .sort()
    .pop();
  return NextResponse.json({ memberSince: who.runner.createdAt, lastGroupRun: last ?? null, active: cardActive(last) });
}
