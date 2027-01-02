// node far.mjs shapes.bin name triangles [x,y,z/x,y,z/...]
// one shape of a file of pack.py as it is seen from afar: fewer triangles on the same points, so its picture and its light
// stay. with the places that it is looked at from, seen from itself, what nobody sees from there goes first. it is written into the same file, as F and the number of the shape (src/town/shape.ts). needs meshoptimizer (MIT)
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { MeshoptSimplifier } from "meshoptimizer";

const [path, name, many, eyes = ""] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const raw = gunzipSync(readFileSync(path));
const long = raw.readUInt32LE(0);
const head = JSON.parse(raw.subarray(4, 4 + long));
const body = raw.subarray(4 + long);
const i = head.place.parts.findIndex((p) => p.name === name);
const { at, on } = head.place.parts[i];
const numbers = (key) => {
  const { at, size } = head[key];
  return new Uint16Array(body.buffer.slice(body.byteOffset + at, body.byteOffset + at + size[0] * 2));
};
const real = (key, [low, step]) =>
  Float32Array.from(numbers(key), (v, k) => low[k % low.length] + v * step[k % low.length]);
const points = real(`P${i}`, at);
const whole = Uint32Array.from(numbers(`I${i}`));
/** Which triangles one sees at all from there, on a screen of this many pixels to a metre that is a metre away. */
const SHARP = 2450;
function seen(eye, into) {
  const to = [0, 1.9, 0].map((v, k) => v - eye[k]);
  const far = Math.hypot(...to);
  const f = to.map((v) => v / far);
  const flat = Math.hypot(f[0], f[2]);
  const r = [-f[2] / flat, 0, f[0] / flat];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const W = Math.ceil((SHARP * 6) / far);
  const deep = new Float32Array(W * W).fill(Infinity);
  const who = new Int32Array(W * W).fill(-1);
  const dot = (a, n) =>
    a[0] * (points[n * 3] - eye[0]) +
    a[1] * (points[n * 3 + 1] - eye[1]) +
    a[2] * (points[n * 3 + 2] - eye[2]);
  const on = (n) => {
    const z = dot(f, n);
    return [W / 2 + (dot(r, n) / z) * SHARP, W / 2 - (dot(u, n) / z) * SHARP, z];
  };
  for (let t = 0; t < whole.length; t += 3) {
    const [a, b, c] = [on(whole[t]), on(whole[t + 1]), on(whole[t + 2])];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    const [x0, x1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])];
    const [y0, y1] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])];
    for (let y = Math.max(0, Math.ceil(y0)); y <= Math.min(W - 1, y1); y++)
      for (let x = Math.max(0, Math.ceil(x0)); x <= Math.min(W - 1, x1); x++) {
        const k = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
        const l = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
        if (k < 0 || l < 0 || k + l > 1) continue;
        const z = k * a[2] + l * b[2] + (1 - k - l) * c[2];
        if (z >= deep[y * W + x]) continue;
        deep[y * W + x] = z;
        who[y * W + x] = t / 3;
      }
  }
  const many = new Map();
  for (const t of who) if (t >= 0) many.set(t, (many.get(t) ?? 0) + 1);
  for (const [t, n] of many) if (n > 1) into.add(t);
}
const kept = new Set();
for (const eye of eyes.split("/").filter(Boolean)) seen(eye.split(",").map(Number), kept);
const was = eyes ? whole.filter((_, k) => kept.has(Math.floor(k / 3))) : whole;
const [now, error] = MeshoptSimplifier.simplifyWithAttributes(
  was,
  points,
  3,
  real(`U${i}`, on),
  2,
  [1, 1],
  null,
  +many * 3,
  0.2,
  ["Permissive"],
);
// It comes last, so nothing else in the file moves.
const end = Math.ceil((head[`F${i}`]?.at ?? body.length) / 4) * 4;
head[`F${i}`] = { at: end, type: "uint16", size: [now.length] };
// The arrays begin at a whole number of four bytes.
let text = JSON.stringify(head);
text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
const size = Buffer.alloc(4);
size.writeUInt32LE(Buffer.byteLength(text));
const all = Buffer.alloc(end + now.length * 2);
body.copy(all, 0, 0, Math.min(end, body.length));
Buffer.from(Uint16Array.from(now).buffer).copy(all, end);
writeFileSync(path, gzipSync(Buffer.concat([size, Buffer.from(text), all]), { level: 9 }));
console.log(
  name,
  whole.length / 3,
  "seen",
  was.length / 3,
  "→",
  now.length / 3,
  "off by",
  error,
  readFileSync(path).length,
  "bytes",
);
