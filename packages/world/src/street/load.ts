import { take } from "../ahead";

/** One file with several arrays in it, written by packages/world/model/pack.py. */
export type Blob3D = Record<string, unknown>;
const kinds = {
  int8: Int8Array,
  uint8: Uint8Array,
  int16: Int16Array,
  uint16: Uint16Array,
  uint32: Uint32Array,
  float32: Float32Array,
};
type Slot = { at: number; type: keyof typeof kinds; size: number[] };
const isSlot = (v: unknown): v is Slot => typeof v === "object" && v !== null && "at" in v && "type" in v;

export function unpack(file: ArrayBuffer): Blob3D {
  const length = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, length))) as Blob3D;
  const start = 4 + length;
  for (const [key, v] of Object.entries(head))
    if (isSlot(v))
      head[key] = new kinds[v.type](
        file,
        start + v.at,
        v.size.reduce((a, b) => a * b, 1),
      );
  return head;
}

/** What a picture is, by its name. New ones are AVIF, and some are still WebP (docs/speed.md). */
export const kindOf = (url: string) => (/\.avif(\?|$)/.test(url) ? "image/avif" : "image/webp");

/**
 * Fetches a file and tells how many bytes have come, or takes it from what came ahead (ahead.ts). Inside the Android app
 * the files are local.
 */
export async function bytes(url: string, onBytes?: (n: number) => void, signal?: AbortSignal) {
  const early = await take(url)?.catch(() => undefined);
  if (early) {
    onBytes?.(early.byteLength);
    return whole(early);
  }
  const answer = await fetch(url, { signal });
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  if (!answer.body || !onBytes) return whole(await answer.arrayBuffer());
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const reader = answer.body.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    parts.push(r.value as Uint8Array<ArrayBuffer>);
    onBytes(r.value.length);
  }
  return whole(await new Blob(parts).arrayBuffer());
}
/** Shapes are packed with gzip, which makes them half as big on the way. No server has to know of it. */
function whole(file: ArrayBuffer): Promise<ArrayBuffer> | ArrayBuffer {
  const [a, b] = new Uint8Array(file, 0, Math.min(2, file.byteLength));
  if (a !== 0x1f || b !== 0x8b) return file;
  const packed = new Response(file).body as ReadableStream<Uint8Array<ArrayBuffer>>;
  return new Response(packed.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
