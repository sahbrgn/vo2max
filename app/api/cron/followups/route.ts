import { NextResponse } from "next/server";
import { sendFollowups } from "../../../../lib/notifications";
import { getStore } from "../../../../lib/store";

export const dynamic = "force-dynamic";

/** Il mattino: "Com'è andata?" per le uscite di ieri sera (vedi vercel.json). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "Non autorizzato." }, { status: 401 });
  return NextResponse.json(await sendFollowups(getStore()));
}
