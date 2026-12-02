import { TrackError } from "./types";

/**
 * Il primo file .fit/.gpx/.tcx dentro uno zip (Garmin Connect "Esporta file originale" scarica uno zip).
 * Legge l'indice centrale dello zip e decomprime con DecompressionStream.
 */
export async function unzipTrack(buf: ArrayBuffer): Promise<{ name: string; data: ArrayBuffer }> {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new TrackError("Lo zip non è valido.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true);
    const compSize = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!/\.(fit|gpx|tcx)$/i.test(name) || name.startsWith("__MACOSX")) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = new Uint8Array(buf, start, compSize);
    if (method === 0) return { name, data: raw.slice().buffer };
    if (method !== 8) throw new TrackError("Lo zip usa una compressione non supportata.");
    const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return { name, data: await new Response(stream).arrayBuffer() };
  }
  throw new TrackError("Nello zip non c'è un file di corsa (.fit, .gpx o .tcx).");
}
