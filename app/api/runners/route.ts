import { NextResponse } from "next/server";
import { getCurrent } from "../../../lib/auth";
import { getStore } from "../../../lib/store";
import { validateRunner } from "../../../lib/validate";

/** Crea il profilo dell'utente collegato, o lo aggiorna se esiste già. */
export async function POST(req: Request) {
  const current = await getCurrent();
  if (!current) return NextResponse.json({ error: "Accedi per creare il tuo profilo." }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validateRunner(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  if (!current.runner && !current.account)
    return NextResponse.json({ error: "Accedi per creare il tuo profilo." }, { status: 401 });
  const store = getStore();
  const saved = await store.saveRunner(current.runner?.id, v.value, current.account?.id);
  // Nuovo profilo arrivato da un link d'invito: conta per il badge "Ambasciatore" di chi ha invitato.
  if (!current.runner && typeof body.invitedBy === "string" && body.invitedBy) await store.setInvitedBy(saved.id, body.invitedBy.slice(0, 40));
  return NextResponse.json(saved);
}
