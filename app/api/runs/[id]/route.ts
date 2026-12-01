import { requireRunner } from "../../../../lib/auth";
import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

/** L'organizzatore annulla l'uscita. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const who = await requireRunner();
  if ("response" in who) return who.response;
  return respond(await getStore().deleteRun(id, who.runner.id));
}
