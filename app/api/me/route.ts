import { NextResponse } from "next/server";
import { endSession, getCurrent } from "../../../lib/auth";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** Chi sono: email (se registrato) e profilo da runner. */
export async function GET() {
  const current = await getCurrent();
  const store = getStore();
  const moderation = current?.runner ? await store.getModeration(current.runner.id) : { blocked: [], reported: [] };
  const vouched = current?.runner ? await store.vouchedBy(current.runner.id) : [];
  return NextResponse.json({
    loggedIn: !!current,
    email: current?.account?.email ?? null,
    runner: current?.runner ?? null,
    demo: current?.demo ?? false,
    ...moderation,
    vouched,
  });
}

/** Elimina definitivamente l'account e tutti i dati collegati. */
export async function DELETE() {
  const current = await getCurrent();
  if (!current?.account) return NextResponse.json({ error: "Accedi per eliminare il tuo account." }, { status: 401 });
  await getStore().deleteAccount(current.account.id);
  return endSession(NextResponse.json({ ok: true }));
}
