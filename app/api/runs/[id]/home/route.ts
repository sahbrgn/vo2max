import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

/** Uscita serale: "Sono a casa" (o lo tolgo). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { home?: unknown };
  return respondRun(await getStore().setHome(id, who.runner.id, body.home !== false), who.runner.id);
}
