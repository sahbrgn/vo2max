import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string; action?: string };
  const action = body.action === "leave" ? "leave" : "join";
  return respond(await getStore().setParticipation(id, String(body.runnerId ?? ""), action));
}
