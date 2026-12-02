import { NextResponse, after } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { notifyNewRun } from "../../../lib/notifications";
import { respondRun } from "../../../lib/respond";
import { getStore } from "../../../lib/store";
import { validateRun } from "../../../lib/validate";

export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRun(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  const store = getStore();
  const res = await store.createRun(who.runner.id, v.value);
  // Per le serie si avvisa una volta sola, per la prima data.
  if (res.ok) after(() => notifyNewRun(store, res.value));
  return respondRun(res, who.runner.id);
}
