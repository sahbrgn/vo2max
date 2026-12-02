import { NextResponse } from "next/server";
import { getCurrent } from "../../../lib/auth";
import { publicState } from "../../../lib/privacy";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** Tutti i runner e le uscite, senza i dati riservati (genere, punto esatto per i non iscritti). */
export async function GET() {
  const [state, current] = await Promise.all([getStore().getState(), getCurrent()]);
  return NextResponse.json(publicState(state, current?.runner?.id));
}
