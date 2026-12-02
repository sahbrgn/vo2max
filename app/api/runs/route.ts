import { NextResponse } from "next/server";
import { requireRunner } from "../../../lib/auth";
import { respondRun } from "../../../lib/respond";
import { getStore } from "../../../lib/store";
import { validateRun } from "../../../lib/validate";

export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRun(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  return respondRun(await getStore().createRun(who.runner.id, v.value), who.runner.id);
}
