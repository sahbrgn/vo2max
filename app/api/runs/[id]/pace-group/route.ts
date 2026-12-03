import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** Scelgo il mio sottogruppo di ritmo. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { pace?: unknown };
  return respondRun(await getStore().setPaceGroup(id, who.runner.id, Number(body.pace)), who.runner.id);
}
