import { NextResponse } from "next/server";
import { sendFollowups, sendReminders } from "../../../../lib/notifications";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/**
 * Promemoria del giorno prima e "Com'è andata?" dopo le uscite di oggi. Lo chiama Vercel Cron ogni sera (vedi vercel.json),
 * con l'intestazione "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Non autorizzato." }, { status: 401 });
  const store = getStore();
  return NextResponse.json({ reminders: await sendReminders(store), followups: await sendFollowups(store) });
}
