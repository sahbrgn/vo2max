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
  return NextResponse.json(await getStore().saveRunner(current.runner?.id, v.value, current.account?.id));
}
