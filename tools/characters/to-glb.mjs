// Writes the finished character in the standard glTF format: painted textures, ink lines, skeleton, face shapes and three moves.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import * as T from "three";
import { Alive } from "./view/motion.js";

const HERE = path.dirname(fileURLToPath(import.meta.url)),
  WORK = process.env.WORK ?? `${HERE}/work`,
  name = process.argv[2],
  dir = `${WORK}/${name}`,
  out = process.argv[3] ?? `${WORK}/${name}.glb`;
let raw = fs.readFileSync(`${dir}/fig.bin`);
if (raw[0] === 0x78) raw = zlib.inflateSync(raw);
const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  n0 = new DataView(ab).getUint32(0, true),
  h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n0))),
  o0 = 4 + n0;
execFileSync(process.env.PYTHON ?? "python3", [`${HERE}/eyes.py`, dir], { stdio: "inherit" });
const DT = {
    float32: Float32Array,
    int8: Int8Array,
    uint8: Uint8Array,
    uint16: Uint16Array,
    uint32: Uint32Array,
    int16: Int16Array,
  },
  get = (e) => new DT[e[2]](ab, o0 + e[0], e[1]);
// the packed numbers of a part, back to metres
const pos = (p) => {
    const r = get(p.P);
    if (!p.q) return r;
    const a = new Float32Array(r.length);
    for (let i = 0; i < a.length; i++) a[i] = p.q[i % 3] + r[i] * p.q[3];
    return a;
  },
  morph = (e) => {
    const r = get(e);
    if (e[2] !== "int16") return r;
    const a = new Float32Array(r.length);
    for (let i = 0; i < a.length; i++) a[i] = r[i] * e[3];
    return a;
  };
const g = {
  asset: {
    version: "2.0",
    generator: "Byebored character tools",
    copyright: "Hands: MakeHuman, CC0. The rest is original work for Byebored.",
  },
  extensionsUsed: ["KHR_materials_unlit"],
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [],
  meshes: [],
  skins: [],
  materials: [],
  accessors: [],
  bufferViews: [],
  buffers: [],
  animations: [],
  textures: [],
  images: [],
  samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }],
};
const B = [];
let L = 0;
const view = (a, t) => {
  const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  const p = (4 - (L % 4)) % 4;
  if (p) {
    B.push(Buffer.alloc(p));
    L += p;
  }
  g.bufferViews.push({ buffer: 0, byteOffset: L, byteLength: b.length, ...(t ? { target: t } : {}) });
  B.push(b);
  L += b.length;
  return g.bufferViews.length - 1;
};
const CT = { Float32Array: 5126, Uint8Array: 5121, Int8Array: 5120, Uint32Array: 5125, Uint16Array: 5123 };
const acc = (a, type, { norm, target, mm } = {}) => {
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  const o = { bufferView: view(a, target), componentType: CT[a.constructor.name], count: a.length / n, type };
  if (norm) o.normalized = true;
  if (mm) {
    o.min = [];
    o.max = [];
    for (let k = 0; k < n; k++) {
      let lo = 1 / 0,
        hi = -1 / 0;
      for (let i = k; i < a.length; i += n) {
        lo = Math.min(lo, a[i]);
        hi = Math.max(hi, a[i]);
      }
      o.min.push(lo);
      o.max.push(hi);
    }
  }
  g.accessors.push(o);
  return g.accessors.length - 1;
};
const lin = (c) => Math.max(0, c) ** 2.2,
  J = h.bones.length;
g.nodes.push({ name, children: [1] });
h.bones.forEach((b) => {
  const p = b.p >= 0 ? h.bones[b.p].at : [0, 0, 0];
  g.nodes.push({ name: b.n, translation: b.at.map((v, k) => v - p[k]) });
});
h.bones.forEach((b, i) => {
  if (b.p < 0) return;
  const up = g.nodes[b.p + 1];
  up.children ??= [];
  up.children.push(i + 1);
});
const ib = new Float32Array(J * 16);
h.bones.forEach((b, i) => {
  ib.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.at[0], -b.at[1], -b.at[2], 1], i * 16);
});
g.skins.push({ joints: h.bones.map((_, i) => i + 1), inverseBindMatrices: acc(ib, "MAT4"), skeleton: 1 });
const tex = (f) => {
  g.images.push({ bufferView: view(new Uint8Array(fs.readFileSync(f))), mimeType: "image/png" });
  g.textures.push({ source: g.images.length - 1, sampler: 0 });
  return g.textures.length - 1;
};
const TX = {
  hair: tex(`${dir}/paint-hair.png`),
  skin: tex(`${dir}/paint-skin.png`),
  cloth: tex(`${dir}/paint-body.png`),
};
for (const k of ["eye0", "eye1"]) if (fs.existsSync(`${dir}/${k}.png`)) TX[k] = tex(`${dir}/${k}.png`);
const GR = {};
for (const p of h.parts) {
  if (p.only === "drawn") continue;
  // what lets nothing through is solid: a browser draws see-through parts in an order nobody promises
  const clear =
    p.m === "glass" || (["ink", "glow"].includes(p.m) && get(p.C).some((v, i) => i % 4 === 3 && v < 196));
  const k = p.m === "eye" ? p.name : p.m + (p.o || "") + (clear ? "-clear" : "");
  GR[k] ??= [];
  GR[k].push(p);
}
const LINE = {
  cloth: [0.0022, [0.075, 0.05, 0.07]],
  toon: [0.0022, [0.075, 0.05, 0.07]],
  skin: [0.0012, [0.1, 0.045, 0.045]],
  hull: [0.0016, h.look?.hull ?? [0.15, 0.115, 0.12]],
  metal: [0.0022, [0.1, 0.045, 0.045]],
};
let tris = 0;
const mesh = (nm, ps, line) => {
  const nv = ps.reduce((s, p) => s + p.P[1] / 3, 0),
    P = new Float32Array(nv * 3),
    N = new Float32Array(nv * 3),
    U = new Float32Array(nv * 2),
    C = new Uint8Array(nv * 4),
    Jt = new Uint8Array(nv * 4),
    W = new Uint8Array(nv * 4),
    I = [];
  let b = 0;
  const keys = line ? [] : [...new Set(ps.flatMap((p) => Object.keys(p.mo || {})))],
    M = keys.map(() => new Float32Array(nv * 3)),
    m = ps[0].m;
  for (const p of ps) {
    const c = p.P[1] / 3,
      pp = pos(p),
      nn = get(p.N),
      cc = get(p.C),
      t = get(p.T),
      a = p.A ? get(p.A) : null,
      av = (i, k) => (p.aq ? p.aq[0][k] + a[i * 4 + k] * p.aq[1][k] : a ? a[i * 4 + k] : p.Ac[k]);
    Jt.set(get(p.J), b * 4);
    W.set(get(p.W), b * 4);
    for (let i = 0; i < c; i++) {
      const l = Math.hypot(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) {
        N[(b + i) * 3 + k] = nn[i * 3 + k] / l;
        P[(b + i) * 3 + k] = pp[i * 3 + k] + (line ? (nn[i * 3 + k] / l) * line[0] : 0);
      }
      const f = t[i * 5 + 4] > 32767;
      if (m === "eye") {
        U[(b + i) * 2] = (av(i, 0) + 2.6) / 5.2;
        U[(b + i) * 2 + 1] = (av(i, 1) + 2.6) / 5.2;
      } else {
        U[(b + i) * 2] = t[i * 5 + (f ? 0 : 2)] / 65535;
        U[(b + i) * 2 + 1] = t[i * 5 + (f ? 1 : 3)] / 65535;
      }
      const tint = m === "cloth" ? [av(i, 0), av(i, 1), av(i, 2)] : [1, 1, 1];
      for (let k = 0; k < 3; k++)
        C[(b + i) * 4 + k] = line
          ? 255 * lin(line[1][k])
          : m === "eye" || m === "skin"
            ? 255
            : Math.min(255, 255 * lin((cc[i * 4 + k] / 200) * tint[k]));
      C[(b + i) * 4 + 3] = line || m === "eye" ? 255 : Math.min(255, (cc[i * 4 + 3] / 200) * 255);
    }
    keys.forEach((k, j) => {
      if (p.mo?.[k]) M[j].set(morph(p.mo[k]), b * 3);
    });
    const q = get(p.I);
    for (let i = 0; i < q.length; i += 3)
      line ? I.push(q[i] + b, q[i + 2] + b, q[i + 1] + b) : I.push(q[i] + b, q[i + 1] + b, q[i + 2] + b);
    b += c;
  }
  tris += I.length / 3;
  const at = {
    POSITION: acc(P, "VEC3", { mm: 1, target: 34962 }),
    NORMAL: acc(N, "VEC3", { target: 34962 }),
    JOINTS_0: acc(Jt, "VEC4", { target: 34962 }),
    WEIGHTS_0: acc(W, "VEC4", { norm: 1, target: 34962 }),
    COLOR_0: acc(C, "VEC4", { norm: 1, target: 34962 }),
  };
  const mt = {
    name: nm + (line ? "-line" : ""),
    doubleSided: !line,
    extensions: { KHR_materials_unlit: {} },
    pbrMetallicRoughness: { roughnessFactor: 1, metallicFactor: 0 },
  };
  const tx = m === "eye" ? TX[nm] : TX[m];
  if (!line && tx != null) {
    at.TEXCOORD_0 = acc(U, "VEC2", { target: 34962 });
    mt.pbrMetallicRoughness.baseColorTexture = { index: tx };
  }
  if (nm.endsWith("-clear") && !line) mt.alphaMode = "BLEND";
  g.materials.push(mt);
  const p = {
      attributes: at,
      indices: acc(new Uint32Array(I), "SCALAR", { target: 34963 }),
      material: g.materials.length - 1,
    },
    me = { name: mt.name, primitives: [p] };
  if (keys.length) {
    p.targets = keys.map((_, j) => ({ POSITION: acc(M[j], "VEC3", { mm: 1 }) }));
    me.weights = keys.map(() => 0);
    me.extras = { targetNames: keys };
  }
  g.meshes.push(me);
  g.nodes.push({ name: mt.name, mesh: g.meshes.length - 1, skin: 0 });
  g.nodes[0].children.push(g.nodes.length - 1);
};
// what is see-through is drawn last, and the higher layers after the lower ones
const late = ([k, ps]) => (k.endsWith("-clear") ? 10 : 0) + (ps[0].o || 0);
for (const [k, ps] of Object.entries(GR).sort((a, b) => late(a) - late(b))) {
  const m = ps[0].m;
  if (m !== "hull") mesh(k, ps);
  if (LINE[m]) mesh(k, ps, LINE[m]);
}
const root = new T.Group(),
  bones = [],
  by = {};
for (const b of h.bones) {
  const q = new T.Bone(),
    at = new T.Vector3(...b.at);
  q.userData.at = at;
  if (b.p >= 0) {
    q.position.copy(at).sub(bones[b.p].userData.at);
    bones[b.p].add(q);
  } else {
    q.position.copy(at);
    root.add(q);
  }
  bones.push(q);
  by[b.n] = q;
}
const helpers = () => {
  const I = new T.Quaternion();
  for (const s of ["Left", "Right"]) {
    by[`${s}Elbow1`].quaternion.slerpQuaternions(I, by[`${s}ForeArm`].quaternion, 1 / 3);
    by[`${s}Elbow2`].quaternion.slerpQuaternions(I, by[`${s}ForeArm`].quaternion, 2 / 3);
    by[`${s}Knee`].quaternion.slerpQuaternions(I, by[`${s}Leg`].quaternion, 0.5);
  }
};
const b = { root, by, helpers, morph() {} };
for (const [nm, sp, len] of [
  ["idle", 0, 11.42],
  ["walk", 1.35, 1.25 / 1.35],
  ["run", 6.2, 0],
]) {
  const A = new Alive(b);
  A.nextBlink = 99;
  let T_ = len;
  if (nm === "run") {
    const f = Math.min(1, (sp - 3.4) / 3.1);
    T_ = (2.25 + (3.3 - 2.25) * (f * f * (3 - 2 * f))) / sp;
  }
  for (let i = 0; i < 240; i++) A.update(1 / 60, sp, 0, {});
  A.gazeTo.set(0, 0);
  const F = nm === "idle" ? 120 : 32;
  const times = new Float32Array(F + 1),
    rot = h.bones.map(() => new Float32Array((F + 1) * 4)),
    hip = new Float32Array((F + 1) * 3);
  for (let i = 0; i <= F; i++) {
    times[i] = (T_ * i) / F;
    h.bones.forEach((o, k) => {
      const q = b.by[o.n].quaternion;
      let s = 1;
      if (i) {
        let d = 0;
        ["x", "y", "z", "w"].forEach((c, j) => {
          d += q[c] * rot[k][(i - 1) * 4 + j];
        });
        if (d < 0) s = -1;
      }
      rot[k].set([q.x * s, q.y * s, q.z * s, q.w * s], i * 4);
    });
    b.by.Hips.position.toArray(hip, i * 3);
    const n = Math.max(1, Math.ceil(T_ / F / 0.016));
    for (let s = 0; s < n; s++) {
      A.nextGaze = 9;
      A.gazeTo.set(0, 0);
      A.nextBlink = 99;
      A.update(T_ / F / n, sp, 0, {});
    }
  }
  const ti = acc(times, "SCALAR", { mm: 1 });
  const an = { name: nm, channels: [], samplers: [] };
  h.bones.forEach((_o, k) => {
    an.samplers.push({ input: ti, output: acc(rot[k], "VEC4"), interpolation: "LINEAR" });
    an.channels.push({ sampler: an.samplers.length - 1, target: { node: k + 1, path: "rotation" } });
  });
  an.samplers.push({ input: ti, output: acc(hip, "VEC3"), interpolation: "LINEAR" });
  an.channels.push({
    sampler: an.samplers.length - 1,
    target: { node: h.bones.findIndex((o) => o.n === "Hips") + 1, path: "translation" },
  });
  g.animations.push(an);
}
g.buffers.push({ byteLength: L + ((4 - (L % 4)) % 4) });
let js = Buffer.from(JSON.stringify(g));
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
let bin = Buffer.concat(B);
bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
const hd = Buffer.alloc(12);
hd.writeUInt32LE(0x46546c67, 0);
hd.writeUInt32LE(2, 4);
hd.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const c = (n, t) => {
  const x = Buffer.alloc(8);
  x.writeUInt32LE(n, 0);
  x.writeUInt32LE(t, 4);
  return x;
};
fs.writeFileSync(out, Buffer.concat([hd, c(js.length, 0x4e4f534a), js, c(bin.length, 0x004e4942), bin]));
console.log(out, (12 + js.length + bin.length) / 1e6, "MB", J, "joints", tris, "triangles");
