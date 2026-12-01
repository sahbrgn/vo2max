import { NextResponse } from "next/server";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

/** Tutti i runner e le uscite. Nel prototipo il filtro avviene sul client. */
export async function GET() {
  return NextResponse.json(await getStore().getState());
}
