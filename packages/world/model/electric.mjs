// node packages/world/model/electric.mjs : writes packages/world/assets/town/electric/place.bin.
// The houses, the gate and the city are those of our town, taken out of its files. What is new here is the wall with its meters, the
// bridge and the clock tower, and they wear the painting of design/2027-01-02-electric-street (atlas.py makes it first).
import { mkdirSync, readFileSync } from "node:fs";
import { BRIDGE, FLOOR, HALF, KERB, LAMPS, mid, onBridge, RISE, TOWER, WALL } from "../src/electric/way.ts";
import { open, save, squeeze } from "./place-file.mjs";

const town = (name) => open(new URL(`../assets/town/${name}/place.bin`, import.meta.url));
const atlas = JSON.parse(
  readFileSync(new URL("../../../design/2027-01-02-electric-street/rects.json", import.meta.url)),
);
/** A point of one of the paintings, in its own pixels, on the picture that holds them all. */
const paint = (name) => {
  const r = atlas.rects[name];
  return (x, y) => [
    (r.toX + (x - r.x) * r.scale) / atlas.size[0],
    1 - (r.toY + (y - r.y) * r.scale) / atlas.size[1],
  ];
};
const painted = { ...Object.fromEntries(Object.keys(atlas.rects).map((n) => [n, paint(n)])) };
const signed = (name) => (x, y) => {
  const r = atlas.signs[name];
  return [(r.x + x * r.wide) / atlas.size[0], 1 - (r.y + y * r.high) / atlas.size[1]];
};
painted.sign = signed("name");

class Shape {
  P = [];
  U = [];
  S = [];
  I = [];
  /** Corners in a row around it, each with where it is on the painting. `shade`: from 0, dark, to 255. */
  face(points, on, shade = 255) {
    const n = this.P.length / 3;
    points.forEach((p, i) => {
      this.P.push(...p);
      this.U.push(...on[i]);
      this.S.push(shade);
    });
    for (let i = 2; i < points.length; i++) this.I.push(n, n + i - 1, n + i);
  }
  /** A box that wears one small piece of a painting on every side: [u0, v0] to [u1, v1]. */
  box([x, y, z], [w, h, d], turn, [[u0, v0], [u1, v1]], sides = [1, 1, 1, 1, 1, 1]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const at = (a, b, e) => {
      const [p, q] = [(a * w) / 2, (e * d) / 2];
      return [x + p * c + q * s, y + (b * h) / 2, z - p * s + q * c];
    };
    const faces = [
      [
        [-1, -1, 1],
        [1, -1, 1],
        [1, 1, 1],
        [-1, 1, 1],
      ],
      [
        [1, -1, -1],
        [-1, -1, -1],
        [-1, 1, -1],
        [1, 1, -1],
      ],
      [
        [1, -1, 1],
        [1, -1, -1],
        [1, 1, -1],
        [1, 1, 1],
      ],
      [
        [-1, -1, -1],
        [-1, -1, 1],
        [-1, 1, 1],
        [-1, 1, -1],
      ],
      [
        [-1, 1, 1],
        [1, 1, 1],
        [1, 1, -1],
        [-1, 1, -1],
      ],
      [
        [-1, -1, -1],
        [1, -1, -1],
        [1, -1, 1],
        [-1, -1, 1],
      ],
    ];
    faces.forEach((f, i) => {
      if (sides[i])
        this.face(
          f.map((p) => at(...p)),
          [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ],
          [255, 150, 205, 190, 255, 120][i],
        );
    });
  }
  /** A pipe through these points, that wears a pipe of the painting: its edges are its sides. */
  pipe(points, r, [a, b, c]) {
    const sides = 8;
    for (let k = 1; k < points.length; k++) {
      const [p, q] = [points[k - 1], points[k]];
      const d = q.map((v, i) => v - p[i]);
      const long = Math.hypot(...d);
      const along = d.map((v) => v / long);
      const side = Math.abs(along[1]) > 0.9 ? [0, 0, 1] : cross(along, [0, 1, 0]);
      const up = cross(side, along);
      const ring = (o) =>
        Array.from({ length: sides }, (_, i) => {
          const t = ((i + 0.5) / sides) * 2 * Math.PI;
          return o.map((v, j) => v + r * (side[j] * Math.cos(t) + up[j] * Math.sin(t)));
        });
      const [A, B] = [ring(p), ring(q)];
      const tone = (i) => 0.5 + 0.5 * Math.cos((((i % sides) + 0.5) / sides) * 2 * Math.PI + 0.6);
      const on = (i, far) => [a[0] + (c[0] - a[0]) * far, a[1] + (b[1] - a[1]) * tone(i)];
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        this.face([A[i], A[j], B[j], B[i]], [on(i, 0), on(j, 0), on(j, 1), on(i, 1)]);
      }
    }
  }
  part(name, more = {}) {
    const [p, u] = [squeeze(this.P, 3), squeeze(this.U, 2)];
    return {
      name,
      sheet: "street",
      spots: [[0, 0, 0, 0, 1]],
      at: p.at,
      on: u.at,
      ...more,
      own: {
        P: p.data,
        U: u.data,
        S: Uint8Array.from(this.S),
        I: Uint16Array.from(this.I),
      },
    };
  }
}
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];

// ---- The wall with the meters and their pipes
const works = new Shape();
{
  const { wall, meter, bridge } = painted;
  const { x, from, painted: near, to, high } = WALL;
  const foot = high - 0.3;
  // Where the mirror image begins the meter hangs, and no broken brick lies at it.
  const px = (z) => 235 + ((near - z) / (near - to)) * 977;
  const flat = (a, b, up = false) => {
    const [p, q] = [px(a > near ? 2 * near - a : a), px(b >= near ? 2 * near - b : b)];
    const [y0, y1, top, low] = up ? [foot, high, 62, 102] : [0, foot, 104, 620];
    const o = up ? 0.09 : 0;
    works.face(
      [
        [x + o, y0, a],
        [x + o, y0, b],
        [x + o, y1, b],
        [x + o, y1, a],
      ],
      [wall(p, low), wall(q, low), wall(q, top), wall(p, top)],
    );
  };
  // Further this way the painting goes on as its own mirror image.
  for (const up of [false, true]) {
    flat(near, to, up);
    flat(from, near, up);
  }
  const deep = HALF + 1.3 + x;
  works.face(
    [
      [x, 0, to],
      [x - deep, 0, to],
      [x - deep, foot, to],
      [x, foot, to],
    ],
    [wall(900, 620), wall(1060, 620), wall(1060, 104), wall(900, 104)],
    150,
  );
  // The top of it, and what it throws its own shadow under.
  const stone = (a, b) => [wall(a, 84), wall(b, 84), wall(b, 66), wall(a, 66)];
  works.face(
    [
      [x + 0.09, high, from],
      [x + 0.09, high, to],
      [x - 0.5, high, to],
      [x - 0.5, high, from],
    ],
    stone(70, 1200),
  );
  works.face(
    [
      [x + 0.09, foot, to],
      [x - 0.5, foot, to],
      [x - 0.5, high, to],
      [x + 0.09, high, to],
    ],
    stone(100, 200),
    190,
  );
  works.face(
    [
      [x, foot, from],
      [x, foot, to],
      [x + 0.09, foot, to],
      [x + 0.09, foot, from],
    ],
    [[...wall(300, 110)], [...wall(1000, 110)], [...wall(1000, 112)], [...wall(300, 112)]],
    60,
  );
  const plate = (at, wide, tall, deepIn, turn, [l, t, r, b]) => {
    // The face is the painting, and its sides are the steel of it.
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const P = (a, h, o) => [at[0] + a * c + o * s, at[1] + h, at[2] - a * s + o * c];
    const w = wide / 2;
    const h = tall / 2;
    works.face(
      [P(-w, -h, deepIn), P(w, -h, deepIn), P(w, h, deepIn), P(-w, h, deepIn)],
      [meter(l, b), meter(r, b), meter(r, t), meter(l, t)],
    );
    const steel = [
      meter(l + 30, b - 40),
      meter(l + 50, b - 40),
      meter(l + 50, b - 90),
      meter(l + 30, b - 90),
    ];
    works.face([P(w, -h, deepIn), P(w, -h, 0), P(w, h, 0), P(w, h, deepIn)], steel, 90);
    works.face([P(-w, -h, 0), P(-w, -h, deepIn), P(-w, h, deepIn), P(-w, h, 0)], steel, 150);
    works.face([P(-w, h, deepIn), P(w, h, deepIn), P(w, h, 0), P(-w, h, 0)], steel, 255);
    works.face([P(-w, -h, 0), P(w, -h, 0), P(w, -h, deepIn), P(-w, -h, deepIn)], steel, 60);
  };
  /** So much nearer to the circuit than it was painted, so that one sees them together. */
  const NEAR = 0.45;
  const box = [1418, 186, 1664, 490];
  const small = [1697, 497, 1813, 612];
  const left = Math.PI / 2;
  plate([x, 1.92, 3.3 - NEAR], 0.86, 1.06, 0.24, left, box);
  plate([x, 0.62, 2.45 - NEAR], 0.42, 0.46, 0.18, left, small);
  plate([x, 1.55, -3.55], 0.62, 0.78, 0.22, left, box);
  plate([HALF + 1.26, 1.55, -9.28], 0.6, 0.78, 0.22, -left, box);
  // One clean piece of the painted pipe, all along it.
  const copper = [meter(1345, 97), meter(1345, 126), meter(1352, 97)];
  /** A pipe bends, and has no corners. */
  const bent = (points, r = 0.13) =>
    points.flatMap(([y, z], i) => {
      const [a, b] = [points[i - 1], points[i + 1]];
      if (!a || !b) return [[y, z]];
      const to = ([p, q]) => {
        const long = Math.hypot(p - y, q - z);
        return [y + ((p - y) / long) * r, z + ((q - z) / long) * r];
      };
      const [from, on] = [to(a), to(b)];
      return [0, 0.25, 0.5, 0.75, 1].map((t) =>
        [0, 1].map((k) => from[k] * (1 - t) ** 2 + 2 * [y, z][k] * t * (1 - t) + on[k] * t ** 2),
      );
    });
  const o = x + 0.1;
  const pipe = (points) =>
    works.pipe(
      bent(points).map(([y, z]) => [o, y, z === from ? z : z - NEAR]),
      0.05,
      copper,
    );
  pipe([
    [3.3, from],
    [3.3, 3.45],
    [2.4, 3.45],
  ]);
  pipe([
    [3.02, from],
    [3.02, 3.15],
    [2.4, 3.15],
  ]);
  pipe([
    [1.42, 3.45],
    [0.52, 3.45],
    [0.52, 2.6],
  ]);
  pipe([
    [1.42, 3.15],
    [0.72, 3.15],
    [0.72, 2.6],
  ]);
  pipe([
    [0.4, 2.52],
    [0, 2.52],
  ]);
  pipe([
    [0.4, 2.36],
    [0, 2.36],
  ]);

  // ---- The bridge, and what stands on it
  const wide = BRIDGE.wide;
  const half = wide / 2;
  const arch = (a) => 5.2 + 2.1 * Math.sqrt(Math.max(0, 1 - (a / half) ** 2));
  const on = (a, y) => bridge(60 + ((a + half) / wide) * 1824, 700 + (10.2 - y) * 120);
  const N = 32;
  // Closer together where the arch is steep.
  const along = Array.from({ length: N + 1 }, (_, i) => -Math.cos((i / N) * Math.PI) * half);
  for (let i = 0; i < N; i++) {
    const [a, b] = [along[i], along[i + 1]];
    for (const side of [1, -1]) {
      const z = side * BRIDGE.deep;
      works.face(
        [onBridge(a, arch(a), z), onBridge(b, arch(b), z), onBridge(b, 9.2, z), onBridge(a, 9.2, z)],
        [on(a, arch(a) + 0.03), on(b, arch(b) + 0.03), on(b, 9.2), on(a, 9.2)],
        side > 0 ? 255 : 150,
      );
      works.face(
        [
          onBridge(a, 8.9, z * 1.08),
          onBridge(b, 8.9, z * 1.08),
          onBridge(b, 9.2, z * 1.08),
          onBridge(a, 9.2, z * 1.08),
        ],
        [on(a, 8.9), on(b, 8.9), on(b, 9.19), on(a, 9.19)],
      );
    }
    const under = [on(a, arch(a) + 0.12), on(b, arch(b) + 0.12), on(b, arch(b) + 0.4), on(a, arch(a) + 0.4)];
    works.face(
      [-1, 1].flatMap((s) => (s < 0 ? [a, b] : [b, a]).map((v) => onBridge(v, arch(v), s * BRIDGE.deep))),
      under,
      70,
    );
  }
  const iron = [bridge(400, 703), bridge(420, 708)];
  const rail = (a, y, size) =>
    works.box(onBridge(a, y, BRIDGE.deep * 1.04), size, BRIDGE.turn, iron, [1, 0, 1, 1, 1, 0]);
  rail(0, 10.17, [wide, 0.08, 0.08]);
  rail(0, 9.36, [wide, 0.05, 0.05]);
  for (let i = 0; i <= 52; i++) rail(-half + (i / 52) * wide, 9.67, [0.05, 0.96, 0.05]);
  works.box(
    onBridge(0, BRIDGE.sign, BRIDGE.deep + 0.06),
    [4.75, 1.25, 0.14],
    BRIDGE.turn,
    iron,
    [0, 0, 1, 1, 1, 1],
  );

  // ---- The tower with the clock
  const { tower } = painted;
  const T = TOWER;
  for (let k = 0; k < 4; k++) {
    const turn = T.turn + (k * Math.PI) / 2;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const P = (a, y, o = T.half) => [T.x + a * c + o * s, y, T.z - a * s + o * c];
    const shade = [255, 170, 130, 190][k];
    const low = T.high - 15;
    const brick = (y0, y1, top, bottom) =>
      works.face(
        [P(-T.half, y0), P(T.half, y0), P(T.half, y1), P(-T.half, y1)],
        [tower(64, bottom), tower(496, bottom), tower(496, top), tower(64, top)],
        shade,
      );
    brick(low, T.high, 592, 1496);
    brick(0, low, 592, 1496);
    const e = T.half + 0.5;
    works.face(
      [P(-e, T.high, e), P(e, T.high, e), [T.x, T.roof, T.z]],
      [tower(30, 562), tower(530, 562), tower(280, 30)],
      shade,
    );
    works.face(
      [P(-e, T.high - 0.45, e), P(e, T.high - 0.45, e), P(e, T.high, e), P(-e, T.high, e)],
      [tower(60, 586), tower(500, 586), tower(500, 572), tower(60, 572)],
      shade,
    );
  }
}

/** The signs of the shops: on which side of the street, where along it, how high, and how wide. */
const SHOPS = [
  ["lamps", 1, -5.9, 4.7, 1.75],
  ["bakery", 1, -14, 4.9, 1.7],
  ["cafe", -1, -7.9, 4.25, 1.9],
];

// ---- What gives light by itself: the clock, the windows of the lamp shop, and the sign on the bridge
const shines = new Shape();
{
  const { clock, sign } = painted;
  const T = TOWER;
  const [c, s] = [Math.cos(T.turn), Math.sin(T.turn)];
  const P = (a, b, o) => [T.x + a * c + o * s, T.clock + b, T.z - a * s + o * c];
  const N = 40;
  const ring = Array.from({ length: N }, (_, i) => (i / N) * 2 * Math.PI);
  shines.face(
    ring.map((t) => P(T.r * Math.cos(t), T.r * Math.sin(t), T.half + 0.08)),
    ring.map((t) => clock(860 + 300 * Math.cos(t), 340 - 300 * Math.sin(t))),
  );
  // Three o'clock, as in the drawing.
  const dark = [clock(860 - 290, 340), clock(860 - 288, 342)];
  const hand = (angle, long, wide) => {
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const q = [
      [-wide, -0.35],
      [wide, -0.35],
      [wide * 0.6, long],
      [-wide * 0.6, long],
    ];
    works.face(
      q.map(([a, b]) => P(a * dy + b * dx, b * dy - a * dx, T.half + 0.14)),
      q.map(() => dark[0]),
      40,
    );
  };
  hand(0, 2.15, 0.11);
  hand((3 / 12) * 2 * Math.PI, 1.4, 0.15);
  // The lamp shop: its door, and a window on this side of it and beyond. The one further on is its mirror image.
  for (const [name, z, low, top, back] of [
    ["door", 2.76, RISE, 3.08],
    ["shop", -0.72, 0.5, 3.08],
    ["shop", -4.2, 0.5, 3.08, true],
  ]) {
    const { x: l, y: t, wide, high } = atlas.bays[name];
    const on = (a, b) => [
      (l + (back ? 1 - a : a) * wide) / atlas.size[0],
      1 - (t + b * high) / atlas.size[1],
    ];
    const x = HALF + 1.3 - 0.16;
    shines.face(
      [
        [x, low, z - 1.74],
        [x, low, z + 1.74],
        [x, top, z + 1.74],
        [x, top, z - 1.74],
      ],
      [on(0, 1), on(1, 1), on(1, 0), on(0, 0)],
    );
  }
  shines.face(
    [
      [-2.35, -0.6],
      [2.35, -0.6],
      [2.35, 0.6],
      [-2.35, 0.6],
    ].map(([a, b]) => onBridge(a, BRIDGE.sign + b, BRIDGE.deep + 0.15)),
    [sign(0, 1), sign(1, 1), sign(1, 0), sign(0, 0)],
  );
  // Somebody is at home behind these windows of the brick house: which painting, how far along the street, and how high.
  for (const [name, z, y] of [
    ["curtain", -5.25, 15.75],
    ["person", -5.25, 12.45],
    ["curtain", -2.35, 9.15],
  ]) {
    const { x: l, y: t, wide, high } = atlas.homes[name];
    const on = (a, b) => [(l + a * wide) / atlas.size[0], 1 - (t + b * high) / atlas.size[1]];
    const x = -HALF - 1.3 - 0.2;
    shines.face(
      [
        [x, y - 1.12, z + 1.07],
        [x, y - 1.12, z - 1.07],
        [x, y + 1.12, z - 1.07],
        [x, y + 1.12, z + 1.07],
      ],
      [on(0, 1), on(1, 1), on(1, 0), on(0, 0)],
    );
  }
  // The signs of the shops. Each hangs out over the pavement and is read from both sides.
  for (const [name, side, z, y, w] of SHOPS) {
    const at = signed(name);
    const h = (w * atlas.signs[name].high) / atlas.signs[name].wide;
    const x = mid(z) + side * (HALF + 1.12 - w / 2);
    for (const way of [1, -1])
      shines.face(
        [
          [-w / 2, -h / 2],
          [w / 2, -h / 2],
          [w / 2, h / 2],
          [-w / 2, h / 2],
        ].map(([a, b]) => [x + a * way, y + b, z + 0.05 * way]),
        [at(0, 1), at(1, 1), at(1, 0), at(0, 0)],
      );
  }
}

// ---- Leaves that fell and stay on the wet stone, more of them along the kerbs
{
  let seed = 7;
  const by = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const kinds = Object.values(atlas.leaves);
  for (let i = 0; i < 32; i++) {
    const z = 12 - by() ** 1.3 * 30;
    const side = by() < 0.5 ? -1 : 1;
    const up = by() < 0.4;
    const off = up ? KERB + 0.35 + by() * 1.2 : KERB - 0.12 - by() ** 2.2 * 2.6;
    const [cx, cz] = [mid(z) + side * off, z];
    const [r, turn] = [0.085 + by() * 0.05, by() * 6.28];
    const k = kinds[i % kinds.length];
    // Six points of a leaf, as atlas.py draws it, a little wider than long or the other way round.
    const wide = 1.5 + by() * 0.5;
    const points = [
      [0.5, 0],
      [0.9, 0.34],
      [0.74, 0.78],
      [0.5, 1],
      [0.26, 0.78],
      [0.1, 0.34],
    ];
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    works.face(
      points.toReversed().map(([a, b]) => {
        const [u, v] = [(a - 0.5) * r * wide, (b - 0.5) * r * 2];
        return [cx + u * c + v * s, (up ? RISE : 0) + 0.012, cz - u * s + v * c];
      }),
      points
        .toReversed()
        .map(([a, b]) => [(k.x + a * k.side) / atlas.size[0], 1 - (k.y + b * k.side) / atlas.size[1]]),
    );
  }
}

// ---- The houses of the town, along both sides
const times = town("times");
const H = Math.PI / 2;
const houses = [
  ...[
    ["count-house-24", 2, 0, 0],
    ["count-house-12", -13.4, 0.1, -0.3],
    ["count-house-18", -27.6, 0.5, -0.6],
  ].map((h) => [...h, -1]),
  ...[
    ["count-house-28", 1, 0, 0],
    ["count-house-20", -15.9, 0.16, 0],
    ["count-house-16", -27.4, 0.52, 1.2],
    ["count-house-18", -39.5, 0.85, 3],
  ].map((h) => [...h, 1]),
].map(([name, z, turn, out, side]) => [name, mid(z) + side * (HALF + 1.3) + out, z, turn - side * H]);
houses.push(
  ["count-house-16", -34, -45, 0.9],
  ["count-house-20", -22, -52, 0.45],
  // Behind whoever comes in.
  ["count-house-12", -HALF - 1.3, 17.5, H],
  ["count-house-20", HALF + 1.3, 17.9, -H],
  ["count-house-18", 0.4, 18.6, Math.PI],
);
const GATE = { x: 1.2, z: 15.4, turn: Math.PI };
const [old] = times.place.gates;
const turned = (v) => {
  const by = GATE.turn - old.turn;
  const [dx, dz] = [v[0] - old.x, v[1] - old.z];
  return [
    GATE.x + dx * Math.cos(by) + dz * Math.sin(by),
    GATE.z - dx * Math.sin(by) + dz * Math.cos(by),
    v[2] + by,
    ...v.slice(3),
  ];
};
const wide = Object.fromEntries(times.parts.map((p) => [p.name, -p.at[0][0]]));
const parts = [
  ...times.parts
    .filter((p) => p.name.startsWith("count-house"))
    .map((p) => ({
      ...p,
      spots: houses.filter(([n]) => n === p.name).map(([, x, z, turn]) => [x, 0, z, turn, 1]),
    })),
  ...times.parts
    .filter((p) => p.name === "gate" || p.name.startsWith("sign-to-"))
    .map((p) => ({ ...p, spots: [[GATE.x, 0, GATE.z, GATE.turn, 1]] })),
  works.part("works"),
  shines.part("shines", { live: true }),
];

// ---- Where one walks
const boxes = houses.map(([name, x, z, turn]) => {
  const [half, deep] = [wide[name], 5.75];
  return [x + Math.sin(turn) * (0.1 - deep), z + Math.cos(turn) * (0.1 - deep), turn, half, deep];
});
const wallBox = [WALL.x - 0.7, (WALL.from + WALL.to) / 2, 0, 0.72, (WALL.from - WALL.to) / 2];
const raised = [];
for (let z = 19; z > -52; z--)
  for (const side of [-1, 1]) {
    const m = mid(z - 0.5);
    const steep = Math.hypot(1, 0.027 * Math.max(0, -z - 7.5));
    const [a, b] = [m + side * KERB * steep, m + side * 12].sort((p, q) => p - q);
    raised.push([a, b, z - 1, z, RISE]);
  }
const round = (v) =>
  Array.isArray(v) ? v.map(round) : typeof v === "number" ? Math.round(v * 1e4) / 1e4 : v;
const place = {
  pictures: ["boards", "far", "gate", "left", "paving", "right", "sky", "street", "tower"],
  boxes: {},
  cards: [],
  numbers: [],
  cables: [],
  mood: {
    ...times.place.mood,
    // Warmer and clearer than the town in the evening: the light here comes from the lamps.
    shade: [1.04, 0.95, 0.95],
    dark: [0.66, 0.6, 0.64],
    mist: [0.25, 0.21, 0.31],
    // The pen of the drawing is as clear far away as it is near.
    haze: 0.4,
    power: [-5.47, -2.1],
  },
  start: [1.5, 7.4, 0.5],
  // Every lamp that lights the walls and the ground: the three that come first, two on, and the circuit itself.
  lamps: [],
  lights: [],
  lit: [...LAMPS.slice(0, 5).map(({ x, z }) => [x, 5.9, z, 0, 0, 0]), [WALL.x + 0.5, 2.3, -0.3, 0, 0, 0]],
  towers: [
    [10, -120, 20, 66],
    [-50, -130, 22, 58],
    [28, -150, 18, 96],
    [44, -120, 20, 60],
    [-72, -110, 20, 66],
  ],
  walk: {
    room: [-30, 12, -46, 17.4],
    posts: LAMPS.map(({ x, z }) => [x, z, 0.28]),
    boxes: [...boxes, wallBox],
    solids: [
      ...boxes.map((b) => [...b, 0, 20]),
      [...wallBox, 0, WALL.high],
      [BRIDGE.x, BRIDGE.z, BRIDGE.turn, BRIDGE.wide / 2, BRIDGE.deep, 6.6, 9.2],
    ],
    raised,
  },
  floor: { map: "paving", side: 200, paint: FLOOR },
  gates: [
    {
      to: "square",
      ...GATE,
      stops: { boxes: old.stops.boxes.map(turned), solids: old.stops.solids.map(turned) },
    },
  ],
  hole: times.place.hole,
};
mkdirSync(new URL("../assets/town/electric/", import.meta.url), { recursive: true });
const size = save(new URL("../assets/town/electric/place.bin", import.meta.url), {
  place: round({ ...place, parts: undefined }),
  parts,
  rest: times.rest,
});
const triangles = (p) => (p.own.I.length / 3) * p.spots.length;
console.log(parts.map((p) => `${p.name} ${triangles(p)}`).join("\n"));
console.log(
  "triangles:",
  parts.reduce((s, p) => s + triangles(p), 0),
  "bytes:",
  size,
  "rest:",
  Object.keys(times.rest),
);
