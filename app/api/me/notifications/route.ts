import { NextResponse } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return NextResponse.json(await getStore().getNotifyPrefs(who.runner.id));
}

export async function POST(req: Request) {
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  await getStore().setNotifyPrefs(who.runner.id, { zone: b.zone !== false, dream: b.dream !== false, reminder: b.reminder !== false });
  return NextResponse.json(await getStore().getNotifyPrefs(who.runner.id));
}
