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
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  return respond(await getStore().setGroupMembership(id, who.runner.id, body.action === "leave" ? "leave" : "join"));
}
