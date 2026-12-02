import { NextResponse } from "next/server";
import { getCurrent } from "../../../../lib/auth";
import { getNeighborhood } from "../../../../lib/milano";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getNeighborhood(id)) return NextResponse.json({ error: "Gruppo non trovato." }, { status: 404 });
  const current = await getCurrent();
  return NextResponse.json(await getStore().getGroup(id, current?.runner?.id ?? null));
}
