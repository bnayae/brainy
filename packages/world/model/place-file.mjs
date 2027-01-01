// Opens a place.bin of the town and writes it again, in the format of src/street/load.ts, for a script that adds one thing to it.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

const kinds = { uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
const names = new Map(Object.entries(kinds).map(([name, Kind]) => [Kind, name]));
/** What belongs to a part beside what is said of it: points, painting, shade, triangles, and fewer triangles. */
const OWN = "PUSIT";

/** The place, and every part with its own arrays under `own`, so that parts may come and go in any order. */
export function open(file) {
  const raw = gunzipSync(readFileSync(file));
  const long = raw.readUInt32LE(0);
  const { place, ...slots } = JSON.parse(raw.subarray(4, 4 + long).toString());
  const read = ({ at, type, size }) => {
    const Kind = kinds[type];
    const from = 4 + long + at;
    return new Kind(Uint8Array.from(raw.subarray(from, from + size[0] * Kind.BYTES_PER_ELEMENT)).buffer);
  };
  const parts = place.parts.map((p, i) => ({
    ...p,
    own: Object.fromEntries([...OWN].filter((k) => slots[k + i]).map((k) => [k, read(slots[k + i])])),
  }));
  const mine = new RegExp(`^[${OWN}]\\d+$`);
  const rest = Object.fromEntries(
    Object.entries(slots)
      .filter(([k]) => !mine.test(k))
      .map(([k, v]) => [k, read(v)]),
  );
  return { place, parts, rest };
}
/** Returns how many bytes it is. */
export function save(file, { place, parts, rest }) {
  const slots = [
    ...parts.flatMap(({ own }, i) => Object.entries(own).map(([k, v]) => [k + i, v])),
    ...Object.entries(rest),
  ];
  const head = { place: { ...place, parts: parts.map(({ own: _, ...p }) => p) } };
  let at = 0;
  for (const [key, v] of slots) {
    head[key] = { at, type: names.get(v.constructor), size: [v.length] };
    at += Math.ceil(v.byteLength / 4) * 4;
  }
  let text = JSON.stringify(head);
  text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const size = Buffer.byteLength(text);
  const all = Buffer.alloc(4 + size + at);
  all.writeUInt32LE(size, 0);
  all.write(text, 4);
  for (const [key, v] of slots)
    Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(all, 4 + size + head[key].at);
  const packed = gzipSync(all, { level: 9 });
  writeFileSync(file, packed);
  return packed.length;
}
/** Points in two bytes each: where they begin, how large a step is, and the steps. */
export function squeeze(v, n) {
  const of = (k) => v.filter((_, i) => i % n === k);
  const low = Array.from({ length: n }, (_, k) => Math.min(...of(k)));
  const by = low.map((a, k) => (Math.max(...of(k)) - a) / 65535 || 1);
  return { at: [low, by], data: Uint16Array.from(v, (a, i) => Math.round((a - low[i % n]) / by[i % n])) };
}
