import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { text?: string };
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
  if (!text) return NextResponse.json({ error: "Messaggio vuoto." }, { status: 400 });
  return respondRun(await getStore().addMessage(id, who.runner.id, text), who.runner.id);
}
