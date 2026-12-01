import { NextResponse } from "next/server";
import { respond } from "../../../lib/respond";
import { getStore } from "../../../lib/store";
import { validateRun } from "../../../lib/validate";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRun(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  return respond(await getStore().createRun(String(body.organizerId ?? ""), v.value));
}
