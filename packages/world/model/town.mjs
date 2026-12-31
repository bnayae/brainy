// Turns a painted area of the world into a place one can walk in inside the app (packages/world/src/town).
//
//   node packages/world/model/town.mjs NAME FROM SQUARE
//
// FROM is the folder that design/2026-12-30-painted/pack.py wrote: area.json, area.bin and the paintings. SQUARE is the
// same for the square, because the gates are small sisters of the ring in its fountain.
// The result is packages/world/assets/town/NAME/: place.bin, in the format of src/street/load.ts, and the paintings.
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";

/** The gates of every place: where each one leads, where it stands, and which way it looks (0 is towards us). */
const gates = {
  square: [
    { to: "times", x: 9.3, z: 0.6, turn: -0.75, board: "board-times" },
    { to: "fractions", x: 9.0, z: -8.6, turn: -0.62, board: "board-fractions" },
    { to: "geometry", x: -10.4, z: -3.2, turn: 0.7, board: "board-geometry" },
  ],
  times: [{ to: "square", x: 3.4, z: 23.2, turn: Math.PI }],
  fractions: [{ to: "square", x: 11.4, z: 19.2, turn: Math.PI }],
};
/** How big a gate is next to the ring in the fountain, and where the foot of that ring is. */
const SMALL = 0.52;
const FOOT = 1.02;

const [, , name, from, square] = process.argv;
if (!gates[name] || !from || !square) throw new Error("node packages/world/model/town.mjs NAME FROM SQUARE");
const out = new URL(`../assets/town/${name}/`, import.meta.url).pathname;
const kinds = { P: Float32Array, U: Float32Array, S: Uint8Array };
const open = (folder) => {
  const list = JSON.parse(readFileSync(`${folder}/area.json`, "utf8"));
  const raw = readFileSync(`${folder}/area.bin`);
  const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
  const parts = list.parts.map((p) => {
    const take = (k, Kind) => new Kind(bin, p[k][0], p[k][1]);
    const [P, U, S] = ["P", "U", "S"].map((k) => take(k, kinds[k]));
    return { ...p, P, U, S, I: take("I", p.wide ? Uint32Array : Uint16Array) };
  });
  return { list, parts };
};
const { list, parts } = open(from);
const city = name === "square" ? { parts } : open(square);

/** The triangles of a part that `keep` wants, with their points moved. Under `floor` it is cut off, straight. */
function cut(part, keep, move, floor = Number.NEGATIVE_INFINITY) {
  const { P, U, S, I } = part;
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], U[i * 2], U[i * 2 + 1], S[i]];
  const now = new Map();
  const [p, u, s, index] = [[], [], [], []];
  const put = (v) => {
    const key = v.join();
    if (!now.has(key)) {
      now.set(key, s.length);
      p.push(...move(v));
      u.push(v[3], v[4]);
      s.push(Math.round(v[5]));
    }
    return now.get(key);
  };
  for (let t = 0; t < I.length; t += 3) {
    const three = [at(I[t]), at(I[t + 1]), at(I[t + 2])];
    if (!three.every(keep)) continue;
    const left = [];
    three.forEach((a, i) => {
      const b = three[(i + 1) % 3];
      if (a[1] >= floor) left.push(a);
      if (a[1] >= floor !== b[1] >= floor) {
        // Always from the higher one, so that neighbours meet in the very same point.
        const [h, l] = a[1] > b[1] ? [a, b] : [b, a];
        const k = (h[1] - floor) / (h[1] - l[1]);
        left.push(h.map((v, j) => v + (l[j] - v) * k));
      }
    });
    for (let i = 2; i < left.length; i++) index.push(put(left[0]), put(left[i - 1]), put(left[i]));
  }
  return { P: p, U: u, S: s, I: index };
}
const find = (all, part) => {
  const p = all.find((q) => q.name === part);
  if (!p) throw new Error(`There is no part ${part}`);
  return p;
};
const ring = cut(
  find(city.parts, "fountain-ring"),
  ([x, y, z]) => y > 0 && Math.abs(x) < 3.7 && Math.abs(z) < 1.3,
  ([x, y, z]) => [x * SMALL, (y - FOOT) * SMALL, z * SMALL],
  FOOT,
);
// The hole in it: the nearest point of the ring in every direction from its middle.
const high = Math.max(...ring.P.filter((_, i) => i % 3 === 1));
const middle = high / 2;
const RAYS = 48;
const hole = Array.from({ length: RAYS }, () => 9);
for (let i = 0; i < ring.P.length; i += 3) {
  const [x, y] = [ring.P[i], ring.P[i + 1] - middle];
  const k = Math.round((Math.atan2(y, x) / (2 * Math.PI)) * RAYS + RAYS) % RAYS;
  hole[k] = Math.min(hole[k], Math.hypot(x, y));
}
// A direction without a point takes the middle of its neighbours.
for (let k = 0; k < RAYS; k++)
  if (hole[k] === 9) {
    const [a, b] = [-1, 1].map((d) => {
      let i = k + d;
      while (hole[(i + RAYS) % RAYS] === 9) i += d;
      return hole[(i + RAYS) % RAYS];
    });
    hole[k] = (a + b) / 2;
  }

const mine = gates[name];
const wide = Math.max(...ring.P.filter((_, i) => i % 3 === 0));
const all = [
  ...parts,
  { name: "gate", sheet: "gate", ...ring, spots: mine.map(({ x, z, turn }) => [x, 0, z, turn]) },
];
for (const { board, x, z, turn } of mine) {
  if (!board) continue;
  const b = find(city.parts, board);
  const [xs, ys, zs] = [0, 1, 2].map((k) => [...b.P].filter((_, i) => i % 3 === k));
  const mid = (v) => (Math.min(...v) + Math.max(...v)) / 2;
  const k = 0.92;
  // It stands on top of the ring, in its middle.
  const whole = cut(
    b,
    () => true,
    ([a, h, c]) => [(a - mid(xs)) * k, (h - Math.min(...ys)) * k + high - 0.04, (c - mid(zs)) * k],
  );
  all.push({ name: `${board}-gate`, sheet: b.sheet, ...whole, spots: [[x, 0, z, turn]] });
}

// Points take two bytes and not four: finer than half a millimetre in a part of thirty metres.
const slots = {};
const squeeze = (v, wide_) => {
  const lo = Array.from({ length: wide_ }, () => Infinity);
  const hi = lo.map(() => -Infinity);
  v.forEach((a, i) => {
    lo[i % wide_] = Math.min(lo[i % wide_], a);
    hi[i % wide_] = Math.max(hi[i % wide_], a);
  });
  const step = lo.map((a, k) => (hi[k] - a) / 65535 || 1);
  return { lo, step, data: Uint16Array.from(v, (a, i) => Math.round((a - lo[i % wide_]) / step[i % wide_])) };
};
const written = all.map((p, i) => {
  const [P, U] = [squeeze(Array.from(p.P), 3), squeeze(Array.from(p.U), 2)];
  slots[`P${i}`] = P.data;
  slots[`U${i}`] = U.data;
  slots[`S${i}`] = Uint8Array.from(p.S);
  slots[`I${i}`] = (p.S.length > 65535 ? Uint32Array : Uint16Array).from(p.I);
  return { name: p.name, sheet: p.sheet, spots: p.spots, at: [P.lo, P.step], on: [U.lo, U.step] };
});

// What stops one, and what the camera may not stand in. Through the ring itself it sees.
const walk = structuredClone(list.walk);
for (const { x, z, turn } of mine) {
  const put = (a, b) => [
    x + a * Math.cos(turn) + b * Math.sin(turn),
    z - a * Math.sin(turn) + b * Math.cos(turn),
  ];
  walk.boxes.push([x, z, turn, wide, 0.24]);
  for (const s of [-1, 1]) walk.solids.push([...put(s * wide * 0.86, 0), turn, wide * 0.17, 0.4, 0, high]);
  walk.solids.push([x, z, turn, wide * 0.7, 0.4, high * 0.8, high + 1.1]);
}
const { parts: _parts, area: _area, shots: _shots, doors: _doors, ...rest } = list;
const pictures = [...new Set([...list.pictures, "gate"])];
const place = {
  ...rest,
  pictures,
  walk,
  parts: written,
  gates: mine.map(({ to, x, z, turn }) => ({ to, x, z, turn })),
  hole: { middle, reach: hole.map((v) => Math.round(v * 1000) / 1000) },
};

const NAMES = new Map([
  [Uint8Array, "uint8"],
  [Uint16Array, "uint16"],
  [Uint32Array, "uint32"],
]);
let at = 0;
const head = { place };
for (const [key, v] of Object.entries(slots)) {
  head[key] = { at, type: NAMES.get(v.constructor), size: [v.length] };
  at += Math.ceil(v.byteLength / 4) * 4;
}
let text = JSON.stringify(head);
text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
const file = Buffer.alloc(4 + Buffer.byteLength(text) + at);
file.writeUInt32LE(Buffer.byteLength(text), 0);
file.write(text, 4);
for (const [key, v] of Object.entries(slots))
  Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(file, 4 + Buffer.byteLength(text) + head[key].at);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(`${out}place.bin`, file);
let bytes = file.length;
for (const p of pictures) {
  const source = p === "gate" ? `${square}/fountain-s.webp` : `${from}/${p}-s.webp`;
  copyFileSync(source, `${out}${p}.webp`);
  bytes += statSync(source).size;
}
console.log(name, `${Math.round(bytes / 1000)} KB, of it ${Math.round(file.length / 1000)} KB of shapes`);
