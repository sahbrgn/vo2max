import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** Fare (o lasciare) il chiudifila. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { take?: unknown };
  return respondRun(await getStore().setSweeper(id, who.runner.id, body.take !== false), who.runner.id);
}
