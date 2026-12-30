// node thin.mjs in/fig.bin out.bin [triangles to aim for] [error]
// a lighter copy of a figure for a page: fewer triangles, the same pictures, bones and face shapes.
// the face, the eyes and the lines keep all of theirs; the outline shell of the hair gives up the most
import fs from "node:fs";
import zlib from "node:zlib";
import { MeshoptSimplifier as MS } from "meshoptimizer";

await MS.ready;
const [a, out, want = "80000", err = ".006"] = process.argv.slice(2);
let raw = fs.readFileSync(a);
if (raw[0] === 0x78) raw = zlib.inflateSync(raw);
const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const n0 = new DataView(ab).getUint32(0, true);
const h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n0)));
if (h.v !== 2) throw new Error("only the packed format (v 2)");
const DT = {
  float32: Float32Array,
  int8: Int8Array,
  uint8: Uint8Array,
  uint16: Uint16Array,
  uint32: Uint32Array,
  int16: Int16Array,
};
const get = (e) => new DT[e[2]](ab, 4 + n0 + e[0], e[1]);
const B = [];
let L = 0;
const app = (x) => {
  const b = Buffer.from(x.buffer, x.byteOffset, x.byteLength),
    i = L;
  B.push(b);
  L += b.length;
  const p = (4 - (L % 4)) % 4;
  if (p) {
    B.push(Buffer.alloc(p));
    L += p;
  }
  return [i, x.length, x.constructor.name.replace("Array", "").toLowerCase()];
};
const KEEP = /neck|eye|lash|lens|lip|brow|mouth|nose|crease|low|bridge|face/;
const kept = (p) => KEEP.test(p.name) || p.m === "ink" || p.m === "eye" || p.m === "skin" || p.mo;
const count = (f) => h.parts.filter(f).reduce((s, p) => s + p.I[1] / 3, 0);
const hull = (p) => p.m === "hull";
const fixed = count(kept),
  free = count((p) => !kept(p) && !hull(p)),
  shell = count((p) => !kept(p) && hull(p));
// the shell gets half the share of the rest
const share = Math.min(1, (+want - fixed) / (free + shell * 0.5));
const parts = [];
let t0 = 0,
  t1 = 0;
for (const p of h.parts) {
  if (/^sleeve[LR]/.test(p.name)) continue; // only for the pose of the drawing
  const P = get(p.P),
    n = P.length / 3,
    N = get(p.N),
    C = get(p.C);
  let I = new Uint32Array(get(p.I));
  t0 += I.length / 3;
  if (!kept(p) && share < 1) {
    const at = new Float32Array(n * 5),
      F = new Float32Array(n * 3),
      T = get(p.T);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        F[i * 3 + k] = P[i * 3 + k] * p.q[3];
        at[i * 5 + k] = N[i * 3 + k] / 127;
      }
      for (let k = 0; k < 2; k++) at[i * 5 + 3 + k] = T[i * 5 + k] / 65535;
    }
    const r = share * (hull(p) ? 0.5 : 1);
    const [s] = MS.simplifyWithAttributes(
      I,
      F,
      3,
      at,
      5,
      hull(p) ? [0.02, 0.02, 0.02, 0, 0] : [0.1, 0.1, 0.1, 1, 1],
      null,
      Math.floor((I.length / 3) * r) * 3,
      hull(p) ? +err * 3 : +err,
      ["LockBorder", "ErrorAbsolute"],
    );
    if (s.length) I = s;
  }
  t1 += I.length / 3;
  const map = new Int32Array(n).fill(-1),
    ix = [];
  for (const i of I)
    if (map[i] < 0) {
      map[i] = ix.length;
      ix.push(i);
    }
  const pick = (e) => {
    const x = get(e),
      w = x.length / n,
      r = new x.constructor(ix.length * w);
    ix.forEach((i, j) => {
      for (let k = 0; k < w; k++) r[j * w + k] = x[i * w + k];
    });
    return app(r);
  };
  const e = { ...p };
  for (const k of ["P", "N", "C", "T", "J", "W", "A", "G"]) if (p[k]) e[k] = pick(p[k]);
  e.I = app(
    ix.length < 65536 ? Uint16Array.from(I, (i) => map[i]) : Uint32Array.from(I, (i) => map[i]),
  );
  if (p.mo) {
    e.mo = {};
    for (const k in p.mo) e.mo[k] = [...pick(p.mo[k]), ...p.mo[k].slice(3)];
  }
  parts.push(e);
}
let js = Buffer.from(JSON.stringify({ ...h, parts }));
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
const hd = Buffer.alloc(4);
hd.writeUInt32LE(js.length);
const z = zlib.deflateSync(Buffer.concat([hd, js, ...B]), { level: 9 });
fs.writeFileSync(out, z);
console.log(out, t0, "->", t1, "triangles", (z.length / 1e6).toFixed(2), "MB");
