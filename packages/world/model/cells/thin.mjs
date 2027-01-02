// The same things with fewer triangles, for where they stand far away: node thin.mjs FILE.bin SHARE [HOW FAR a surface may move, next to the size of the thing]
// It uses the points that are there, and so the same painting. Written into the same file: `F`, and where each thing is in it.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

const [file, share = "0.3", off = "0.06", between, offBetween = "0.03"] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const raw = gunzipSync(readFileSync(file));
const long = raw.readUInt32LE(0);
const head = JSON.parse(raw.subarray(4, 4 + long).toString());
const start = 4 + long;
const kinds = {
  uint8: Uint8Array,
  int8: Int8Array,
  uint16: Uint16Array,
  int16: Int16Array,
  uint32: Uint32Array,
  float32: Float32Array,
};
const get = (k) => {
  const { at, type, size } = head[k];
  const n = size.reduce((a, b) => a * b, 1);
  return new kinds[type](
    raw.buffer.slice(
      raw.byteOffset + start + at,
      raw.byteOffset + start + at + n * kinds[type].BYTES_PER_ELEMENT,
    ),
  );
};
const [lo, step] = head.at;
const points = Float32Array.from(get("P"), (v, i) => lo[i % 3] + v * step[i % 3]);
const index = Uint32Array.from(get("I"));
const all = [];
const far = {};
const things = head.things ?? { all: [0, index.length] };
// Another SHARE and HOW FAR make a step between, `mid ...`, for what is neither near nor far.
for (const [before, part, move] of [
  ["", share, off],
  ["mid ", between, offBetween],
])
  for (const [name, [from, count]] of part ? Object.entries(things) : []) {
    const most = Math.floor((count / 3) * Number(part)) * 3;
    const own = index.slice(from, from + count);
    const [less] = MeshoptSimplifier.simplify(own, points, 3, most, Number(move), []);
    far[before + name] = [all.length, less.length];
    for (const i of less) all.push(i);
  }
const parts = Object.entries(head)
  .filter(([k, v]) => v?.type && k !== "F")
  .map(([k]) => [k, get(k)]);
parts.push(["F", index.length && head.I.type === "uint16" ? Uint16Array.from(all) : Uint32Array.from(all)]);
const next = Object.fromEntries(Object.entries(head).filter(([, v]) => !v?.type));
next.far = far;
const data = [];
let at = 0;
for (const [k, a] of parts) {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const type = Object.keys(kinds).find((n) => a instanceof kinds[n]);
  next[k] = { at, type, size: k === "F" ? [a.length] : head[k].size };
  const pad = Buffer.alloc((4 - (b.length % 4)) % 4);
  data.push(b, pad);
  at += b.length + pad.length;
}
let j = Buffer.from(JSON.stringify(next));
j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
const size = Buffer.alloc(4);
size.writeUInt32LE(j.length);
const out = gzipSync(Buffer.concat([size, j, ...data]), { level: 9 });
writeFileSync(file, out);
console.log(
  file,
  index.length / 3,
  "triangles, from afar",
  all.length / 3,
  Math.round(out.length / 1024),
  "KB",
);
