import { after } from "next/server";
import { requireRunner } from "../../../../../lib/auth";
import { notifyPromoted } from "../../../../../lib/notifications";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";
import type { Participation } from "../../../../../lib/store/types";

/** Partecipo / non partecipo più / mettimi in lista d'attesa. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  const action: Participation = body.action === "leave" ? "leave" : body.action === "wait" ? "wait" : "join";
  const store = getStore();
  const before = action === "leave" ? await store.getRun(id) : null;
  const res = await store.setParticipation(id, who.runner.id, action);
  // Chi era in lista d'attesa ed è entrato riceve un avviso.
  if (res.ok && before) {
    const promoted = res.value.participants.find((p) => !before.participants.includes(p));
    if (promoted) after(() => notifyPromoted(store, res.value, promoted));
  }
  return respondRun(res, who.runner.id);
}
