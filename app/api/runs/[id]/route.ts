import { respond } from "../../../../lib/respond";
import { getStore } from "../../../../lib/store";

/** L'organizzatore annulla l'uscita. */
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { runnerId?: string };
  return respond(await getStore().deleteRun(id, String(body.runnerId ?? "")));
}
