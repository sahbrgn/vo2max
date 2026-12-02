import { getCurrent } from "../../../../../../lib/auth";
import { parseAvatar } from "../../../../../../lib/groups";
import { getStore } from "../../../../../../lib/store";

/** Una foto dell'uscita: la vede solo chi c'era. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; photoId: string }> }) {
  const { id, photoId } = await params;
  const [current, photo, run] = await Promise.all([getCurrent(), getStore().getRunPhoto(photoId), getStore().getRun(id)]);
  const viewer = current?.runner?.id;
  if (!photo || !run || photo.runId !== id || !viewer || !run.participants.includes(viewer))
    return new Response("Not found", { status: 404 });
  const { type, bytes } = parseAvatar(photo.data);
  return new Response(new Uint8Array(bytes), {
    // Privata: non deve finire in cache condivise.
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400" },
  });
}
