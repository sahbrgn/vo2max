import { NextResponse } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { getNeighborhood } from "../../../../../lib/milano";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getNeighborhood(id)) return NextResponse.json({ error: "Gruppo non trovato." }, { status: 404 });
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
  if (!text) return NextResponse.json({ error: "Messaggio vuoto." }, { status: 400 });
  return respond(await getStore().addGroupMessage(id, who.runner.id, text));
}
