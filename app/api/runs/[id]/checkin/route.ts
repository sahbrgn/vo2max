import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** "C'ero" / "Non c'ero": lo dice un iscritto dopo la partenza. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { present?: unknown };
  return respondRun(await getStore().setCheckin(id, who.runner.id, body.present !== false), who.runner.id);
}
