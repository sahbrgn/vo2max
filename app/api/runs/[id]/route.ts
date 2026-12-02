import { NextResponse, after } from "next/server";
import { requireRunner } from "../../../../lib/auth";
import { notifyCancelled } from "../../../../lib/notifications";
import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

/** L'organizzatore annulla l'uscita (con ?serie=1 anche le successive della serie). */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const scope = new URL(req.url).searchParams.get("serie") === "1" ? "series" : "one";
  const store = getStore();
  const res = await store.deleteRun(id, who.runner.id, scope);
  if (!res.ok) return respond(res);
  after(() => notifyCancelled(store, res.value, who.runner.id));
  return NextResponse.json({ ok: true, deleted: res.value.length });
}
