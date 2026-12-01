import { NextResponse } from "next/server";
import { readDb } from "../../../lib/db";

export const dynamic = "force-dynamic";

/** Tutti i runner e le uscite. Nel prototipo il filtro avviene sul client. */
export function GET() {
  return NextResponse.json(readDb());
}
