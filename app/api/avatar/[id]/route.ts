import { parseAvatar } from "../../../../lib/groups";
import { getStore } from "../../../../lib/store";

/** Foto profilo di un runner. L'indirizzo cambia a ogni nuova foto (?v=…), quindi si può tenere in cache. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getStore().getAvatar(id);
  if (!data) return new Response("Not found", { status: 404 });
  const { type, bytes } = parseAvatar(data);
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=604800, immutable" },
  });
}
