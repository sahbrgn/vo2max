import { requireRunner } from "../../../../../lib/auth";
import { respondRun } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  const action = body.action === "leave" ? "leave" : "join";
  return respondRun(await getStore().setParticipation(id, who.runner.id, action), who.runner.id);
}
