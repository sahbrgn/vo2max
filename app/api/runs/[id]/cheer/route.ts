import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** "Incoraggia": un applauso (o lo tolgo) a chi c'era. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { to?: unknown; on?: unknown };
  if (typeof body.to !== "string" || !body.to) return NextResponse.json({ error: "Chi vuoi applaudire?" }, { status: 400 });
  return respondRun(await getStore().setCheer(id, who.runner.id, body.to, body.on !== false), who.runner.id);
}
