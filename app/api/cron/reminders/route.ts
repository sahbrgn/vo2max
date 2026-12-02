import { NextResponse } from "next/server";
import { sendReminders } from "../../../../lib/notifications";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/**
 * Promemoria del giorno prima. Lo chiama Vercel Cron ogni sera (vedi vercel.json),
 * con l'intestazione "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Non autorizzato." }, { status: 401 });
  return NextResponse.json(await sendReminders(getStore()));
}
