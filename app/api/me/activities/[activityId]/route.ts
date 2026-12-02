import { requireRunner } from "../../../../../lib/auth";
import { respond } from "../../../../../lib/respond";
import { getStore } from "../../../../../lib/store";

export async function DELETE(_req: Request, { params }: { params: Promise<{ activityId: string }> }) {
  const { activityId } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return respond(await getStore().deleteActivity(who.runner.id, activityId));
}
