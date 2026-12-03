import { requireRunner } from "../../../../../lib/auth";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** "Ci sono" / "Non ci sono più". */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { going?: unknown };
  return respond(await getStore().setEventGoing(id, who.runner.id, body.going !== false));
}
