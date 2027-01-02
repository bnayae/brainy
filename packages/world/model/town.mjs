// Turns the painted areas of the world into places one can walk in inside the app (packages/world/src/town).
//
//   node packages/world/model/town.mjs DATA [NAME...]
//
// DATA holds a folder for each area, that design/2026-12-30-painted/pack.py wrote: area.json, area.bin and the
// paintings. DATA/boards is what boards.py made.
// The result is packages/world/assets/town/NAME/: place.bin, in the format of src/street/load.ts and packed with gzip, and the paintings.
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { floorOf } from "../../../design/2026-12-30-painted/view/floors.js";
import { thin } from "./thin.mjs";
import { readable } from "./writing.mjs";

/** The gates of every place: where each one leads, where it stands, and which way it looks (0 is towards us). */
const home = (x, z) => ({ to: "square", x, z, turn: Math.PI });
const gates = {
  square: [
    { to: "times", x: 9.3, z: 0.6, turn: -0.75 },
    { to: "fractions", x: 9.0, z: -8.6, turn: -0.62 },
    { to: "geometry", x: -10.4, z: -3.2, turn: 0.7 },
    { to: "harbour", x: -13.6, z: 8.4, turn: 0.8 },
    { to: "languages", x: 10.5, z: -17.5, turn: -0.55 },
    { to: "biology", x: -9.5, z: -16.5, turn: 0.5 },
    { to: "countries", x: -1.0, z: -17.5, turn: 0.05 },
  ],
  times: [home(3.4, 23.2)],
  fractions: [home(11.4, 19.2)],
  harbour: [home(4.8, 23.6)],
  biology: [home(2.2, 25.5)],
  languages: [home(-1.2, 25.0)],
  countries: [home(0, 24.6)],
  chemistry: [home(1.6, 27.6)],
  geometry: [
    home(1.2, 20),
    { to: "roofs", x: -11.4, z: 0.4, turn: 0.75 },
    { to: "stage", x: 13.4, z: 0.6, turn: -0.75 },
    { to: "fields", x: 19.5, z: 9.5, turn: -1.25 },
    // The mosaic lies on the ground, so it has no ring: one steps onto it (src/town/lying.ts).
    { to: "mosaic", x: 10.2, z: 16.8, turn: 0, lies: true },
  ],
};
/** Where one begins, when it isn't where the painting was looked at from: a little before the gate. */
const starts = { chemistry: [1.6, 21.8, 0] };
/** Paintings that are looked at from close by, to read them. The rest are half as large. */
const whole = { chemistry: ["elements"] };
/** The folder of an area, where it isn't called like the place. */
const areas = { square: "square", times: "street" };
/**
 * What stands over a gate. The square has signs of its own for four of them. Three places lend theirs: the part, how
 * much of its foot stays out, and how wide it gets. The rest is a plank with a word.
 */
const own = {
  times: "board-times",
  fractions: "board-fractions",
  geometry: "board-geometry",
  harbour: "board-division",
};
const lent = {
  biology: { part: "sign-grown", from: 0.2, wide: 3.1 },
  languages: { part: "type-sign", from: 3.8, wide: 2.7 },
  countries: { part: "departures", from: 2.35, wide: 2.9 },
};
/** How big a gate is next to the ring in the fountain, and where the foot of that ring is. */
const SMALL = 0.52;
const FOOT = 1.02;

const [, , DATA, ...names] = process.argv;
if (!DATA || names.some((n) => !gates[n]))
  throw new Error(`node packages/world/model/town.mjs DATA [${Object.keys(gates).join(" ")}]`);
const folder = (name) => `${DATA}/${areas[name] ?? name}`;
const kinds = { P: Float32Array, U: Float32Array, S: Uint8Array };
const open = (path) => {
  const list = JSON.parse(readFileSync(`${path}/area.json`, "utf8"));
  const raw = readFileSync(`${path}/area.bin`);
  const bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
  const parts = list.parts.map((p) => {
    const take = (k, Kind) => new Kind(bin, p[k][0], p[k][1]);
    const [P, U, S] = ["P", "U", "S"].map((k) => take(k, kinds[k]));
    return { ...p, P, U, S, I: take("I", p.wide ? Uint32Array : Uint16Array) };
  });
  return { list, parts };
};
const city = open(folder("square"));
const boards = JSON.parse(readFileSync(`${DATA}/boards/boards.json`, "utf8"));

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

const wide = Math.max(...ring.P.filter((_, i) => i % 3 === 0));
const STRIPS = 11;
/** How far up and down the hole is open, so far aside from its middle. */
const half = (aside) => {
  let h = 0;
  while (h < high) {
    const k = Math.round((Math.atan2(h, aside) / (2 * Math.PI)) * RAYS + RAYS) % RAYS;
    if (Math.hypot(aside, h) > hole[k]) return h;
    h += 0.02;
  }
  return h;
};
const across = (P) =>
  [0, 1, 2].map((k) =>
    P.reduce(([a, b], v, i) => (i % 3 === k ? [Math.min(a, v), Math.max(b, v)] : [a, b]), [9e9, -9e9]),
  );
/** A part on top of the ring, in its middle. */
const over = (part, keep, k) => {
  const [xs, ys, zs] = across(cut(part, keep, (v) => v.slice(0, 3)).P);
  const mid = ([a, b]) => (a + b) / 2;
  const move = ([a, h, c]) => [(a - mid(xs)) * k, (h - ys[0]) * k + high - 0.04, (c - mid(zs)) * k];
  return cut(part, keep, move);
};
/** A plank with a word on both its sides, from the picture of the boards. */
function plank({ to: [u0, v0, u1, v1] }) {
  const [w, h, d] = [1.15, 0.29, 0.05];
  const y = high + h - 0.06;
  const b = { P: [], U: [], S: [], I: [] };
  const side = (corners, a, c) => {
    const n = b.S.length;
    for (const [i, [px, py, pz]] of corners.entries()) {
      b.P.push(px * w, y + py * h, pz * d);
      b.U.push(u0 + (u1 - u0) * (i === 0 || i === 3 ? a : c), i < 2 ? v0 + 0.004 : v1 - 0.004);
      b.S.push(255);
    }
    b.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  side(
    [
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ],
    0.01,
    0.99,
  );
  side(
    [
      [1, -1, -1],
      [-1, -1, -1],
      [-1, 1, -1],
      [1, 1, -1],
    ],
    0.01,
    0.99,
  );
  side(
    [
      [1, -1, 1],
      [1, -1, -1],
      [1, 1, -1],
      [1, 1, 1],
    ],
    0.03,
    0.05,
  );
  side(
    [
      [-1, -1, -1],
      [-1, -1, 1],
      [-1, 1, 1],
      [-1, 1, -1],
    ],
    0.03,
    0.05,
  );
  side(
    [
      [-1, 1, 1],
      [1, 1, 1],
      [1, 1, -1],
      [-1, 1, -1],
    ],
    0.03,
    0.05,
  );
  side(
    [
      [-1, -1, -1],
      [1, -1, -1],
      [1, -1, 1],
      [-1, -1, 1],
    ],
    0.03,
    0.05,
  );
  return b;
}
/** A sign that is read from behind too: its front, turned round, takes the place of its back. */
function both({ P, U, S, I }) {
  const b = { P: [...P], U: [...U], S: [...S], I: [] };
  const n = S.length;
  for (let i = 0; i < n; i++) {
    b.P.push(-P[i * 3], P[i * 3 + 1], -P[i * 3 + 2]);
    b.U.push(U[i * 2], U[i * 2 + 1]);
    b.S.push(S[i]);
  }
  for (let t = 0; t < I.length; t += 3) {
    const three = [I[t], I[t + 1], I[t + 2]];
    const [p, q, r] = three.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
    const [e, f] = [q, r].map((v) => v.map((a, k) => a - p[k]));
    const way = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const front = way[2] / (Math.hypot(...way) || 1);
    if (front > -0.35) b.I.push(...three);
    if (front > 0.35) b.I.push(...three.map((i) => i + n));
  }
  return b;
}
const made = {};
/** The sign over the gate that leads to a place, and the painting it is on. */
function sign(to) {
  if (made[to]) return made[to];
  if (own[to]) {
    const part = find(city.parts, own[to]);
    made[to] = { sheet: part.sheet, ...both(over(part, () => true, 0.92)) };
  } else if (lent[to]) {
    const { part: called, from, wide: w } = lent[to];
    const part = find(open(folder(to)).parts, called);
    const keep = ([, y]) => y > from;
    const [[x0, x1]] = across(cut(part, keep, (v) => v.slice(0, 3)).P);
    const g = over(part, keep, w / (x1 - x0));
    const { to: there, of } = boards[to];
    for (let i = 0; i < g.U.length; i++) {
      const [k, t] = [i % 2, g.U[i]];
      g.U[i] = there[k] + ((t - of[k]) / (of[k + 2] - of[k])) * (there[k + 2] - there[k]);
    }
    made[to] = { sheet: "boards", ...both(g) };
  } else made[to] = { sheet: "boards", ...plank(boards[to]) };
  return made[to];
}

/**
 * The globe of the street of countries, in two: its ball and its foot, because in the app another ball takes the place of
 * this one, which can be turned (src/town/globe). Its ring of brass round the equator goes: there it is a line on the map.
 */
function globe(part) {
  if (part.name !== "globe") return [part];
  const far = ([x, y, z]) => Math.hypot(x, y - 4, z);
  const ball = (v) => far(v) < 2.64;
  const ring = (v) => far(v) > 2.66 && far(v) < 2.86;
  return [
    { ...part, name: "globe-ball", apart: true, ...cut(part, ball, (v) => v.slice(0, 3)) },
    { ...part, name: "globe-foot", apart: true, ...without(part, [ball, ring]) },
  ];
}
/** A part without the triangles that lie wholly in one of these. */
function without(part, all) {
  const { P, I } = part;
  const at = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const left = [];
  for (let t = 0; t < I.length; t += 3) {
    const three = [I[t], I[t + 1], I[t + 2]];
    if (!all.some((is) => three.every((i) => is(at(i))))) left.push(...three);
  }
  return cut(
    { ...part, I: left },
    () => true,
    (v) => v.slice(0, 3),
  );
}

function make(name) {
  const from = folder(name);
  const out = new URL(`../assets/town/${name}/`, import.meta.url).pathname;
  const { list, parts } = open(from);
  const mine = gates[name];
  const stand = mine.filter((g) => !g.lies);
  const all = [
    ...parts.flatMap(readable).flatMap(globe),
    { name: "gate", sheet: "gate", ...ring, spots: stand.map(({ x, z, turn }) => [x, 0, z, turn]) },
    ...stand
      // The square's own signs are in its own painting. Elsewhere only the signs of the boards are at hand.
      .map(({ to, x, z, turn }) => ({ name: `sign-to-${to}`, ...sign(to), spots: [[x, 0, z, turn]] })),
  ];
  if (list.floor.rise && mine.some(({ z }) => z < list.floor.edge))
    throw new Error("a gate stands on a step");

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
    return {
      lo,
      step,
      data: Uint16Array.from(v, (a, i) => Math.round((a - lo[i % wide_]) / step[i % wide_])),
    };
  };
  const written = all.map((p, i) => {
    const [P, U] = [squeeze(Array.from(p.P), 3), squeeze(Array.from(p.U), 2)];
    slots[`P${i}`] = P.data;
    slots[`U${i}`] = U.data;
    slots[`S${i}`] = Uint8Array.from(p.S);
    slots[`I${i}`] = (p.S.length > 65535 ? Uint32Array : Uint16Array).from(p.I);
    const less = p.sheet === "gate" ? null : thin(p.P, p.I);
    if (less) slots[`T${i}`] = slots[`I${i}`].constructor.from(less);
    return {
      name: p.name,
      sheet: p.sheet,
      single: p.single,
      apart: p.apart,
      spots: p.spots,
      at: [P.lo, P.step],
      on: [U.lo, U.step],
    };
  });

  // What stops one, and what the camera may not stand in. Through the ring itself it sees.
  // Each gate keeps its own, because one that leads to something that isn't ready doesn't stand there.
  const stops = ({ x, z, turn }) => {
    const put = (a, b) => [
      x + a * Math.cos(turn) + b * Math.sin(turn),
      z - a * Math.sin(turn) + b * Math.cos(turn),
    ];
    return {
      boxes: [[x, z, turn, wide, 0.24]],
      solids: [
        // The ring in narrow strips, each one solid under the hole and over it.
        ...Array.from({ length: STRIPS }, (_, i) => ((i + 0.5) / STRIPS) * 2 - 1).flatMap((k) => {
          const strip = [...put(k * wide, 0), turn, wide / STRIPS, 0.24];
          const h = half(k * wide);
          if (Math.abs(k) < 0.4) return [];
          return h < 0.25
            ? [[...strip, 0, high]]
            : [
                [...strip, 0, middle - h],
                [...strip, middle + h, high],
              ];
        }),
        [x, z, turn, wide * 0.7, 0.4, high * 0.8, high + 1.1],
      ],
    };
  };
  const {
    parts: _parts,
    area: _area,
    shots: _shots,
    doors: _doors,
    bow: _bow,
    pictures: _pictures,
    floor: F,
    // What only the street of chemistry has (src/town/lab).
    glass,
    neon,
    wakes,
    wall,
    ...rest
  } = list;
  const pictures = [...new Set([...list.pictures, ...all.map((p) => p.sheet)])];
  const first = (...options) => options.find((o) => pictures.includes(o));
  const floor = {
    // Circles that one could stand in are only where something happens (quiet-rings.mjs).
    paint: floorOf(name === "geometry" ? { ...F, rings: F.rings.filter((r) => !r[3]), marks: [] } : F),
    map: first("paving", "bricks", "ground", "stones", "setts", "turf", "lanes", "climes", "hexes"),
    table: first("floor", "ring", "ladder", "ground"),
    dry: F.dry,
    still: F.still,
    side: name === "square" ? 320 : 160,
    step: F.kind === "shapes" ? [F.edge, F.rise] : undefined,
  };
  const place = {
    ...rest,
    start: starts[name] ?? list.start,
    lab: wakes && { glass, neon, trail: { points: F.trail, colours: F.colours }, wakes, wall },
    floor,
    parts: written,
    gates: mine.map((g) => ({ ...g, stops: g.lies ? { boxes: [], solids: [] } : stops(g) })),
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
  const packed = gzipSync(file, { level: 9 });
  writeFileSync(`${out}place.bin`, packed);
  let bytes = packed.length;
  for (const p of pictures) {
    const source =
      p === "gate"
        ? `${folder("square")}/fountain-s.webp`
        : p === "boards"
          ? `${DATA}/boards/boards.webp`
          : `${from}/${p}${whole[name]?.includes(p) ? "" : "-s"}.webp`;
    copyFileSync(source, `${out}${p}.webp`);
    bytes += statSync(source).size;
  }
  console.log(name, `${Math.round(bytes / 1000)} KB, of it ${Math.round(packed.length / 1000)} KB of shapes`);
}
for (const name of names.length ? names : Object.keys(gates)) make(name);
