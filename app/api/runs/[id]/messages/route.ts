import { NextResponse } from "next/server";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string; text?: string };
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 500) : "";
  if (!text) return NextResponse.json({ error: "Messaggio vuoto." }, { status: 400 });
  return respond(await getStore().addMessage(id, String(body.runnerId ?? ""), text));
}
