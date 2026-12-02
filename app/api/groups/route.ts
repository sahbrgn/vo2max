import { NextResponse } from "next/server";
import { getCurrent } from "../../../lib/auth";
import { getStore } from "../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getCurrent();
  return NextResponse.json(await getStore().listGroups(current?.runner?.id ?? null));
}
