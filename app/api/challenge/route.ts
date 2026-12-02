import { NextResponse } from "next/server";
import { getCurrent } from "../../../lib/auth";
import { buildChallenge, monthRange } from "../../../lib/challenge";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** La sfida del mese: km corsi insieme e classifica delle zone. */
export async function GET() {
  const now = new Date();
  const { from, to } = monthRange(now);
  const store = getStore();
  const [runs, state, current] = await Promise.all([store.runsBetween(from, to), store.getState(), getCurrent()]);
  return NextResponse.json(buildChallenge(runs, state.runners, current?.runner?.id ?? undefined, now));
}
