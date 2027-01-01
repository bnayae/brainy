// Builds the street of the body (packages/world/src/town/body): its houses, its square with the canal, the hall of bones, the
// ribs with the heart, the hall of the brain, the hand, the strand of DNA and the white cell.
//
//   node packages/world/model/body/street.mjs SHAPES
//
// SHAPES holds what anatomy.py and plate.py wrote. Into packages/world/assets/town/body go things.bin, place.bin and the plan.
// ../README.md says how all of it is made again.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { open, save } from "../place-file.mjs";
import {
  along, arch, ball, block, box, chance, hand, placed, redCell, rim, shape, sheet, tube, turned, V,
} from "./forms.mjs"; // biome-ignore format: a list
import { Pack } from "./pack.mjs";
import {
  COVERS,
  DNA,
  FRONT,
  ground,
  HAND,
  HILL,
  PLATE,
  planned,
  REACH,
  RING,
  SIDE,
  SIDES,
  SQUARE,
} from "./plan.mjs";
import { sign } from "./signs.mjs";

const [, , SHAPES] = process.argv;
if (!SHAPES) throw new Error("node packages/world/model/body/street.mjs SHAPES");
const assets = new URL("../../assets/town/", import.meta.url).pathname;
/** Steps lie a hair over each other, or whoever stands exactly between two would stand on the ground. */
const step = (x0, x1, z0, z1, y) => walk.raised.push([x0 - 1e-3, x1 + 1e-3, z0 - 1e-3, z1 + 1e-3, y]);
const pack = new Pack();
const walk = { room: [-24.6, 24.6, -57.6, 46.4], posts: [], boxes: [], solids: [], raised: [], arches: [] };
/** Nobody walks through this box, and the camera doesn't stand in it. */
const stops = (x, z, turn, wide, deep, high, from = 0) => {
  if (!from) walk.boxes.push([x, z, turn, wide, deep]);
  walk.solids.push([x, z, turn, wide, deep, from, high]);
};

const IVORY = { tint: "#f7ecd6", shine: 0.1 };
const PALE = { tint: "#fbf2df" };
const BRASS = { tint: "#c98a4e", kind: "brass", shine: 0.3 };
const IRON = { tint: "#3f4a58", shine: 0.25 };
const BONE = { tint: "#f6ead0", shine: 0.16 };
const WARM = { tint: "#f8e8c8", kind: "bone", shine: 0.2 };
const SAND = { tint: "#e9d9bb" };
const GREENS = ["#5f9140", "#7fae4c", "#4e7f3b", "#e0876c", "#6f9f45"];

// ---- what anatomy.py made
const drawn = JSON.parse(readFileSync(`${SHAPES}/shapes.json`, "utf8"));
const raw = readFileSync(`${SHAPES}/shapes.bin`);
const real = (name) => {
  const { n, t, at } = drawn[name];
  const take = (from, many, Kind) => new Kind(Uint8Array.from(raw.subarray(from, from + many * 4)).buffer);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(take(at[0], n * 3, Float32Array), 3));
  g.setAttribute("normal", new T.BufferAttribute(take(at[1], n * 3, Float32Array), 3));
  g.setIndex(new T.BufferAttribute(take(at[2], t * 3, Uint32Array), 1));
  return g;
};

// ---- the houses. Each is whole from every side.
function house(into, x, z, turn, { wide = 11, high, deep = 6, tint, across = 3, full = true }) {
  const s = pack.group(into);
  const m = placed(x, 0, z, turn);
  const put = (g, look, line = 0.012) => s.add(g.applyMatrix4(m), look, line);
  put(box(wide, high, deep, 0, high / 2), { tint, kind: "stone" }, 0.03);
  put(box(wide + 0.5, 0.5, deep + 0.5, 0, high + 0.1), IVORY, 0.022);
  put(box(wide + 0.24, 0.3, deep + 0.24, 0, 4), IVORY, 0.018);
  const step = wide / across;
  const floors = Math.floor((high - 1.5 - 4.6) / 3.3) + 2;
  const glass = (lit) =>
    lit ? { tint: "#f3c98a", kind: "window", shine: 0.3 } : { tint: "#4f7f93", kind: "window", shine: 0.5 };
  for (let f = 0; f < floors; f++)
    for (let i = 0; i < across; i++) {
      const at = -wide / 2 + step * (i + 0.5);
      const low = f === 0;
      const [w, h, y] = low
        ? [step * 0.66, 3.1, 0.1]
        : [Math.min(1.25, step * 0.5), 2.1, 4.6 + (f - 1) * 3.3];
      if (!low && y + h > high - 0.3) break;
      const front = (g) => g.translate(at, y, deep / 2);
      put(front(rim(arch(w + 0.34, h + 0.2), arch(w, h), 0.16)), PALE, full ? 0.014 : 0);
      put(front(sheet(arch(w, h), 0.03)), glass(chance(i * 5 + f * 3 + x, 3) > 0.62), 0);
      if (!full) continue;
      put(front(new T.PlaneGeometry(0.06, h).translate(0, h / 2, 0.06)), PALE, 0);
      put(front(new T.PlaneGeometry(w, 0.06).translate(0, h * 0.56, 0.06)), PALE, 0);
      if (low) continue;
      put(box(w + 0.5, 0.12, 0.5, at, y - 0.1, deep / 2 + 0.2), IVORY, 0.01);
      if (chance(i + f * 7 + z, 5) > 0.45)
        for (let q = 0; q < 3; q++)
          put(
            ball(at - w / 2 + (q + 0.5) * (w / 3), y + 0.12, deep / 2 + 0.3, 0.27, 0.18, 0.15, 6),
            { tint: ["#5d8f3e", "#79a84a", "#e0705c"][(q + i) % 3] },
            0.008,
          );
    }
  if (!full) return;
  for (const e of [-1, 1])
    for (let f = 0; f < floors - 1; f++)
      for (const b of [-deep * 0.22, deep * 0.24]) {
        const y = 4.6 + f * 3.3;
        if (y + 2.1 > high - 0.3) break;
        const aside = (g) =>
          g
            .translate(0, y, 0)
            .rotateY((e * Math.PI) / 2)
            .translate((e * wide) / 2, 0, b);
        put(aside(rim(arch(1.3, 2.3, 4), arch(1, 2.1, 4), 0.14)), PALE, 0.012);
        put(aside(sheet(arch(1, 2.1, 4), 0.03)), glass(chance(f * 3 + b + x, 4) > 0.6), 0);
      }
  // What is on its roof.
  const kind = Math.abs(Math.round(x * 7 + z * 3)) % 4;
  const [w, d, y] = [wide - 0.7, deep - 0.7, high + 0.36];
  put(box(w, 0.06, d, 0, y), { tint: ["#d7b48c", "#c98f68", "#cdbfa6", "#b9a488"][kind], kind: "tiles" }, 0);
  const garden = (a, b, c, e) => {
    put(box(c, 0.34, e, a, y + 0.16, b), { tint: "#cdb793" }, 0.008);
    for (let i = 0; i < c * e * 1.1; i++)
      put(
        ball(
          a + (chance(i, 3 + kind) - 0.5) * (c - 0.5),
          y + 0.42 + 0.14 * chance(i, 8),
          b + (chance(i, 5 + kind) - 0.5) * (e - 0.4),
          0.42,
          0.34,
          0.42,
          6,
        ),
        { tint: GREENS[i % 5] },
        0.006,
      );
  };
  if (kind === 0) {
    garden(-w * 0.3, 0, w * 0.34, d * 0.86);
    for (let i = 0; i < 5; i++)
      put(box(0.1, 0.1, d * 0.7, w * 0.06 + i * 0.75, y + 2.3), { tint: "#8a6a4a" }, 0.005);
    for (const a of [w * 0.04, w * 0.04 + 3.1])
      for (const b of [-d * 0.33, d * 0.33])
        put(box(0.12, 2.3, 0.12, a, y + 1.15, b), { tint: "#8a6a4a" }, 0.005);
  }
  if (kind === 1) {
    put(box(w * 0.5, 1.5, d * 0.55, -w * 0.14, y + 0.75), {
      tint: "#7fb3b6",
      kind: "greenhouse",
      shine: 0.7,
    });
    garden(w * 0.34, 0, w * 0.22, d * 0.8);
  }
  if (kind === 2) {
    for (let i = 0; i < 6; i++)
      put(
        box(1.5, 0.06, 1)
          .rotateX(0.42)
          .translate(-w * 0.28 + (i % 3) * 1.75, y + 0.45, (i > 2 ? 1 : -1) * d * 0.2),
        { tint: "#2e4a72", kind: "panel", shine: 0.7 },
        0.006,
      );
    put(
      new T.CylinderGeometry(0.8, 0.8, 1.5, 14).translate(w * 0.34, y + 1.35, -d * 0.15),
      { tint: "#a8744e" },
      0.01,
    );
    put(new T.ConeGeometry(0.95, 0.6, 14).translate(w * 0.34, y + 2.4, -d * 0.15), { tint: "#7c5a42" }, 0.01);
  }
  if (kind === 3) {
    garden(0, -d * 0.28, w * 0.9, d * 0.34);
    for (const [a, tint_] of [
      [-w * 0.28, "#e07a5f"],
      [w * 0.05, "#f2cc8f"],
      [w * 0.32, "#81b29a"],
    ]) {
      put(new T.CylinderGeometry(0.04, 0.04, 1.8, 5).translate(a, y + 0.9, d * 0.18), { tint: "#8a6a4a" }, 0);
      put(new T.ConeGeometry(1.15, 0.5, 8).translate(a, y + 1.95, d * 0.18), { tint: tint_ }, 0.008);
    }
  }
}
const TINTS = ["#ffe9d2", "#ffd9c4", "#f4ead2", "#ffe2bd"];
for (const e of [-1, 1]) {
  for (let i = 0; i < 8; i++) {
    const high = [9.2, 12.6, 8.6, 11.4, 13.2, 9.8, 12.4, 10.2][(i + (e > 0 ? 3 : 0)) % 8];
    house(
      `houses-${e < 0 ? "left" : "right"}-${i >> 1}`,
      e * (SIDE + 3),
      38 - i * 12.1 + (e > 0 ? 1.4 : 0),
      (-e * Math.PI) / 2,
      { high, tint: TINTS[(i + (e > 0 ? 2 : 0)) % 4], across: 3 + (i % 2) },
    );
  }
  // A second row, for the gaps and for whoever looks over the roofs.
  for (let i = 0; i < 9; i++)
    house("houses-behind", e * (SIDE + 17), 42 - i * 12.3, (-e * Math.PI) / 2, {
      wide: 11.4,
      deep: 8,
      high: [12.4, 9.6, 14.2, 10.8, 13][(i * 3 + (e > 0 ? 1 : 0)) % 5],
      tint: TINTS[(i * 3 + 1) % 4],
      full: false,
    });
}
for (const [x, high, t] of [
  [-19.5, 10.4, 0],
  [-6.6, 13.2, 1],
  [6.6, 11.6, 3],
  [19.5, 12.8, 2],
]) {
  house("houses-far", x, -61, 0, { wide: 12.4, high, tint: TINTS[t], across: 4 });
  house("houses-near", -x, 50, Math.PI, { wide: 12.4, high: high - 0.8, tint: TINTS[3 - t], across: 4 });
}
for (let i = 0; i < 6; i++)
  house("houses-behind", -31 + i * 12.4, -78, 0, {
    wide: 11.6,
    deep: 8,
    high: [13, 10.4, 15, 11.6][i % 4],
    tint: TINTS[(i + 2) % 4],
    full: false,
  });

// ---- the ribs, true in every bone, and the heart that stands in their mouth
const CAGE = new T.Matrix4().makeScale(1.35, 1.35, 1.35).setPosition(0, 0, 9.5);
{
  const s = pack.group("ribs");
  const ribs = real("ribs").applyMatrix4(CAGE);
  s.add(ribs, BONE, 0.026);
  s.add(real("gristle").applyMatrix4(CAGE), { tint: "#d9e6ea", shine: 0.3 }, 0.02);
  // Where a rib comes down to the ground nobody walks through it.
  const at = ribs.getAttribute("position");
  const cells = new Map();
  // The back is a low ridge along the middle, and one goes round it.
  const ridge = 2.1;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (y < 0.35 || y > 1.8 || Math.abs(x) < ridge) continue;
    const key = `${Math.round(x / 0.55)},${Math.round(z / 0.55)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([x, z]);
  }
  // And the camera keeps out of them, higher up too.
  const tall = new Map();
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (y < 0.35 || y > 5.5) continue;
    const key = `${Math.round(x / 0.9)},${Math.round(z / 0.9)},${Math.floor(y / 1.3)}`;
    const now = tall.get(key) ?? [x, x, z, z, y, y];
    tall.set(key, [
      Math.min(now[0], x),
      Math.max(now[1], x),
      Math.min(now[2], z),
      Math.max(now[3], z),
      Math.min(now[4], y),
      Math.max(now[5], y),
    ]);
  }
  const back = [...Array(at.count).keys()]
    .filter((i) => Math.abs(at.getX(i)) < 0.4 && at.getY(i) < 1)
    .map((i) => at.getZ(i));
  // At its end there is room to come round it to the stairs.
  const [near, far] = [Math.max(...back), Math.min(...back) + 1.3];
  walk.boxes.push([0, (near + far) / 2, 0, ridge, (near - far) / 2]);
  for (const [x0, x1, z0, z1, y0, y1] of tall.values())
    walk.solids.push([(x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, y0, y1]);
  for (const all of cells.values()) {
    const [x, z] = [0, 1].map((k) => all.reduce((n, p) => n + p[k], 0) / all.length);
    walk.posts.push([
      x,
      z,
      Math.min(0.34, 0.12 + Math.max(...all.map((p) => Math.hypot(p[0] - x, p[1] - z)))),
    ]);
  }
}
export const HEART = { scale: 1.3, at: [-1.17, -22.56, -15.11] };
{
  const m = new T.Matrix4().makeScale(1.3, 1.3, 1.3).setPosition(...HEART.at);
  const s = pack.group("heart");
  s.add(real("heart-muscle").applyMatrix4(m), { tint: "#c9473f", kind: "muscle", shine: 0.16 }, 0.016);
  s.add(real("heart-atrium").applyMatrix4(m), { tint: "#b04a55", kind: "muscle", shine: 0.16 }, 0.016);
  s.add(real("heart-red").applyMatrix4(m), { tint: "#d9463c", kind: "vessel", shine: 0.16 }, 0.016);
  s.add(real("heart-blue").applyMatrix4(m), { tint: "#6a7fc4", kind: "vessel", shine: 0.16 }, 0.016);
  s.add(real("heart-crown").applyMatrix4(m), { tint: "#e8b45c", shine: 0.2 }, 0.005);
  for (const [x, z] of [
    [1.15, -15.1],
    [-2, -14.4],
  ])
    pack.group("canal").add(
      turned(
        [
          [0.9, 0],
          [1.25, 0],
          [1.25, 0.36],
          [1.1, 0.46],
          [0.9, 0.46],
        ],
        28,
      ).translate(x, 0, z),
      { tint: "#e9dcc4" },
      0.01,
    );
  stops(-0.3, -14.4, 0, 3, 1.5, 9);
}

// ---- the hill, and on it the hall of the brain
const UP = 6;
/** How high the hill is, so far from its middle. */
const slope = (r) => {
  const t = Math.min(1, Math.max(0, (13.2 - r) / 6.4));
  return UP * t * t * (3 - 2 * t);
};
{
  const s = pack.group("hill");
  const line = Array.from({ length: 17 }, (_, i) => [13.2 - (6.4 * i) / 16, slope(13.2 - (6.4 * i) / 16)]);
  s.add(
    turned([...line, [0, UP]], 64).translate(HILL[0], 0.02, HILL[1]),
    { tint: "#9db35a", kind: "grass" },
    0,
  );
  for (let i = 0; i < 26; i++) {
    const y = slope(13.2 - (6.4 * (i + 1)) / 26) + 0.1;
    s.add(
      box(4.8 - i * 0.04, y, 6.4 / 26 + 0.02, 0, y / 2, HILL[1] + 13.2 - 6.4 * ((i + 0.5) / 26)),
      { tint: i % 2 ? "#eadcc0" : "#dccaa6" },
      0,
    );
  }
  for (const e of [-1, 1])
    for (const [q, y] of [
      [13.3, 0.3],
      [6.6, 6.1],
    ]) {
      s.add(
        turned(
          [
            [0, 0],
            [0.5, 0],
            [0.5, 0.2],
            [0.36, 0.3],
            [0.32, 1],
            [0.5, 1.15],
            [0, 1.15],
          ],
          14,
        ).translate(e * 2.8, y - 0.3, HILL[1] + q),
        IVORY,
        0.008,
      );
      for (let i = 0; i < 5; i++)
        s.add(
          ball(
            e * 2.8 + 0.3 * Math.sin(i * 2.4),
            y + 1 + 0.16 * chance(i, 3),
            HILL[1] + q + 0.3 * Math.cos(i * 2.4),
            0.32,
            0.3,
            0.32,
            7,
          ),
          { tint: i % 3 ? "#5f9140" : "#e0705c" },
          0.006,
        );
    }
}
{
  const s = pack.group("hall");
  const big = 1.9;
  const m = new T.Matrix4().makeScale(big, big, big).setPosition(HILL[0], UP, HILL[1]);
  const put = (g, look, line = 0.012) => s.add(g.applyMatrix4(m), look, line * big);
  const [r, high] = [3.05, 3.1];
  put(
    turned(
      [
        [0, 0],
        [r + 0.75, 0],
        [r + 0.75, 0.2],
        [r + 0.4, 0.2],
        [r + 0.4, 0.4],
        [0, 0.4],
      ],
      40,
    ),
    { tint: "#f2e4c9" },
    0.014,
  );
  put(
    new T.CylinderGeometry(r - 0.45, r - 0.45, high, 40, 1, true).translate(0, high / 2 + 0.4, 0),
    { tint: "#ffdcc6", kind: "stone" },
    0,
  );
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    put(
      turned(
        [
          [0.26, 0],
          [0.26, 0.15],
          [0.18, 0.22],
          [0.15, high - 0.5],
          [0.22, high - 0.36],
          [0.26, high - 0.2],
          [0, high - 0.2],
        ],
        10,
      ).translate(Math.sin(a) * (r - 0.05), 0.4, Math.cos(a) * (r - 0.05)),
      IVORY,
      0.009,
    );
    const b = (i / 16) * Math.PI * 2;
    if (i)
      put(
        new T.PlaneGeometry(0.62, 1.8)
          .rotateY(b)
          .translate(Math.sin(b) * (r - 0.42), 1.65, Math.cos(b) * (r - 0.42)),
        { tint: "#4f7f93", kind: "window", shine: 0.5 },
        0,
      );
  }
  put(
    turned(
      [
        [r - 0.8, 0.2],
        [r + 0.2, 0.2],
        [r + 0.3, 0.36],
        [r + 0.3, 0.5],
        [r + 0.5, 0.58],
        [r + 0.5, 0.72],
        [r + 0.34, 0.8],
        [r + 0.3, 1.06],
        [r + 0.38, 1.1],
        [r + 0.38, 1.18],
        [r + 0.16, 1.18],
        [r + 0.1, 0.9],
        [0, 0.9],
      ].map(([a, b]) => [a, b + high]),
      40,
    ),
    IVORY,
    0.014,
  );
  const b = new T.Matrix4().makeScale(3.12, 3.3, 3).setPosition(0, high + 1.71, 0);
  put(real("brain").applyMatrix4(b), { tint: "#f4b3a2", kind: "brain", shine: 0.16 }, 0.014);
  put(real("strip").applyMatrix4(b), { tint: "#ffb545", kind: "strip", shine: 0.16 }, 0.01);
  const door = arch(1.24, 2.22, 8);
  put(
    rim(
      door.map(([x, y]) => [x * 1.28, y * 1.1]),
      door,
      0.7,
    ).translate(0, 0.4, r - 0.8),
    IVORY,
    0.01,
  );
  put(sheet(door).translate(0, 0.4, r - 0.38), { tint: "#ffd48a", kind: "lit" }, 0);
}
// One goes up the stairs to the door. The rest of the hill is too steep.
for (let i = 0; i < 26; i++) {
  const [z0, z1] = [13.2 - (6.4 * (i + 1)) / 26, 13.2 - (6.4 * i) / 26].map((v) => HILL[1] + v);
  step(-2.35, 2.35, z0, z1, slope(13.2 - (6.4 * (i + 1)) / 26) + 0.1);
}

// ---- the hand, and the strand of DNA in its cell
pack.group("hand").add(
  turned(
    [
      [1.9, 0],
      [1.9, 0.25],
      [1.6, 0.36],
      [1.5, 0.7],
      [0, 0.7],
    ],
    32,
  ).translate(HAND[0], 0, HAND[1]),
  SAND,
  0.016,
);
const HAND_AT = placed(HAND[0], 0.7, HAND[1], 0.5, 2.5);
const nerves = hand((g, line = 0.018) =>
  pack.group("hand").add(g.applyMatrix4(HAND_AT), { tint: "#f3c3a2", shine: 0.2 }, line),
).map((l) =>
  l.map((p) =>
    V(...p)
      .applyMatrix4(HAND_AT)
      .toArray()
      .map((v) => Math.round(v * 1e3) / 1e3),
  ),
);
walk.posts.push([...HAND, 1.9]);
stops(...HAND, 0.5, 1.5, 0.9, 7.6);
walk.boxes.pop();
{
  const big = 1.3;
  const s = pack.group("dna");
  const base = [
    [2.3, 0],
    [2.3, 0.2],
    [2, 0.3],
    [1.9, 0.56],
    [0, 0.56],
  ].map((q) => q.map((v) => v * big));
  pack.group("cell").add(turned(base, 36).translate(DNA[0], 0.1, DNA[1]), SAND, 0.018);
  pack.group("cell").add(
    turned(
      [
        [2.12, 0.5],
        [2.3, 0.56],
        [2.3, 0.8],
        [2.1, 0.86],
      ].map((q) => q.map((v) => v * big)),
      36,
    ).translate(DNA[0], 0.1, DNA[1]),
    BRASS,
  );
  for (const a of [0.5, 2.6, 4.7])
    pack.group("cell").add(
      tube(
        Array.from({ length: 9 }, (_, i) => {
          const t = -0.95 + (i / 8) * 2.5;
          return [
            Math.cos(a) * 2.62 * Math.cos(t) * big + DNA[0],
            (2.85 + 2.62 * Math.sin(t)) * big + 0.1,
            Math.sin(a) * 2.62 * Math.cos(t) * big + DNA[1],
          ];
        }),
        0.05,
        20,
        6,
      ),
      BRASS,
      0.01,
    );
  // It turns around its own middle, so it is made there. The steps are always A with T, and C with G.
  const [r, high, turns, thick, steps] = [0.95, 3.9, 1.25, 0.13, 15];
  const at = (t, k) => {
    const a = t * turns * Math.PI * 2 + k * 2.2;
    return V(Math.cos(a) * r, t * high, -Math.sin(a) * r).multiplyScalar(big);
  };
  for (const k of [0, 1])
    s.add(
      tube(
        Array.from({ length: 20 }, (_, i) => at(i / 19, k)),
        thick * big,
        54,
        8,
      ),
      { tint: "#fdf3df", shine: 0.25 },
      0.014,
    );
  const letters = { A: "#e5564f", T: "#e9b93f", C: "#4fb877", G: "#4f8fe0" };
  for (let i = 0; i < steps; i++) {
    const [a, b] = [at((i + 0.5) / steps, 0), at((i + 0.5) / steps, 1)];
    const mid = a.clone().lerp(b, 0.5);
    const pair = ["AT", "TA", "CG", "GC"][(i * 7 + (i >> 1)) % 4];
    for (const [p, q, l] of [
      [a, mid, pair[0]],
      [mid, b, pair[1]],
    ]) {
      const long = p.distanceTo(q);
      s.add(
        along(
          new T.CylinderGeometry(thick * 0.8, thick * 0.8, long - 0.02, 8).translate(0, long / 2, 0),
          p,
          q,
        ),
        { tint: letters[l], shine: 0.3 },
        0.012,
      );
    }
  }
  walk.posts.push([...DNA, 2.95]);
  stops(...DNA, 0, 2.5, 2.5, 7.2);
  walk.boxes.pop();
}

// ---- the blood goes round the square: out of the heart, and back into it
const ring = (a) => [SQUARE[0] + Math.sin(a) * RING, SQUARE[1] - Math.cos(a) * RING];
const flows = [
  [1.2, -15.1], [3.4, -14.2], [5.2, -11.6], [5.9, -8.4],
  ...Array.from({ length: 23 }, (_, i) => ring(0.62 + (i / 22) * (2 * Math.PI - 1.24))),
  [-5.9, -8.4], [-5.2, -11.6], [-3.9, -13.8], [-2, -14.4],
]; // biome-ignore format: a line of points
{
  const s = pack.group("canal");
  const line = new T.CatmullRomCurve3(flows.map(([x, z]) => V(x, 0.07, z)));
  const many = 190;
  for (let i = 0; i < many; i++) {
    const [p, d] = [line.getPointAt(i / (many - 1)), line.getTangentAt(i / (many - 1))];
    const long = line.getLength() / many;
    for (const e of [-1, 1])
      s.add(
        box(long - 0.05, 0.34, 0.27)
          .rotateY(Math.atan2(d.x, d.z) + Math.PI / 2)
          .translate(p.x - d.z * e, 0.12, p.z + d.x * e),
        { tint: i % 2 ? "#e9dcc4" : "#d9c9ab" },
        0.008,
      );
    // Nobody steps into it, but over the bridges.
    const [x, z] = [p.x, p.z];
    const over =
      (Math.abs(z - SQUARE[1]) < SIDES.wide + 0.3 && Math.abs(x) > 6) ||
      (Math.abs(x) < FRONT.wide + 0.3 && z > 8);
    if (i % 2 === 0 && !over) walk.posts.push([x, z, 0.95]);
  }
  const railing = (points) => {
    s.add(
      tube(
        points.map(([x, y, z]) => [x, y + 0.62, z]),
        0.07,
        12,
        6,
      ),
      BRASS,
      0.006,
    );
    for (const [x, y, z] of points.slice(1, -1).filter((_, i) => i % 3 === 0))
      s.add(new T.CylinderGeometry(0.035, 0.035, 0.66, 5).translate(x, y + 0.33, z), IRON, 0.004);
  };
  const { from, to, wide, rise, steps } = FRONT;
  const up = (i, n, h) => 0.06 + h * Math.sin((Math.PI * i) / n);
  for (let i = 0; i < steps; i++) {
    const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
    const y = (up(i, steps, rise) + up(i + 1, steps, rise)) / 2;
    step(-wide, wide, a, b, y);
  }
  // The deck is one smooth arch, and a course of stones at each side.
  const deck = (n, h, put) => {
    const [at, index] = [[], []];
    for (let i = 0; i <= n; i++)
      for (const [w, d] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ])
        at.push(...put(w, i / n, d ? 0 : up(i, n, h)));
    for (let i = 0; i < n; i++) {
      const [a, b] = [i * 4, i * 4 + 4];
      index.push(
        a,
        b,
        a + 1,
        a + 1,
        b,
        b + 1,
        a + 2,
        b + 2,
        a,
        a,
        b + 2,
        b,
        a + 1,
        b + 1,
        a + 3,
        a + 3,
        b + 1,
        b + 3,
      );
    }
    return shape(at, index).toNonIndexed();
  };
  const creased = (g) => {
    g.computeVertexNormals();
    return g;
  };
  s.add(
    creased(deck(steps, rise, (w, t, y) => [w * wide, y, from + (to - from) * t])),
    { tint: "#e6d8bd" },
    0.012,
  );
  for (let i = 1; i < 12; i++)
    s.add(
      box(2 * wide, 0.012, 0.03, 0, up(i, 12, rise) + 0.004, from + ((to - from) * i) / 12),
      { tint: "#a8977c" },
      0,
    );
  for (const e of [-1, 1]) {
    railing(Array.from({ length: 13 }, (_, i) => [e * wide, up(i, 12, rise), from + ((to - from) * i) / 12]));
    walk.boxes.push([e * wide, (from + to) / 2, 0, 0.06, (to - from) / 2]);
  }
  for (const e of [-1, 1]) {
    const q = SIDES;
    for (let i = 0; i < q.steps; i++) {
      const [a, b] = [
        q.from + ((q.to - q.from) * i) / q.steps,
        q.from + ((q.to - q.from) * (i + 1)) / q.steps,
      ];
      const y = (up(i, q.steps, q.rise) + up(i + 1, q.steps, q.rise)) / 2;
      step(Math.min(e * a, e * b), Math.max(e * a, e * b), SQUARE[1] - q.wide, SQUARE[1] + q.wide, y);
    }
    s.add(
      creased(
        deck(q.steps, q.rise, (w, t, y) => [
          e * (q.from + (q.to - q.from) * t),
          y,
          SQUARE[1] - w * e * q.wide,
        ]),
      ),
      { tint: "#e6d8bd" },
      0.012,
    );
    for (let i = 1; i < 8; i++)
      s.add(
        box(
          0.03,
          0.012,
          2 * q.wide,
          e * (q.from + ((q.to - q.from) * i) / 8),
          up(i, 8, q.rise) + 0.004,
          SQUARE[1],
        ),
        { tint: "#a8977c" },
        0,
      );
    for (const w of [-1, 1]) {
      railing(
        Array.from({ length: 10 }, (_, i) => [
          e * (q.from + ((q.to - q.from) * i) / 9),
          up(i, 9, q.rise),
          SQUARE[1] + w * q.wide,
        ]),
      );
      walk.boxes.push([(e * (q.from + q.to)) / 2, SQUARE[1] + w * q.wide, 0, (q.to - q.from) / 2, 0.06]);
    }
  }
}
pack.group("red").add(redCell(0.34, 12), { tint: "#ffffff", shine: 0.55 });
// What one sees in the white cell: a nucleus of three lobes, and grains.
export const WHITE = [6.9, 1.75, 9.6];
{
  const s = pack.group("white");
  const lobes = [
    [-0.42, 0.18, 0.1, 0.52],
    [0.16, 0.44, 0, 0.46],
    [0.46, -0.12, 0.12, 0.5],
  ];
  for (const [x, y, z, r] of lobes)
    s.add(ball(x, y, z, r, r * 0.92, r, 14), { tint: "#7a4fae", shine: 0.1 }, 0.004);
  for (const [a, b] of [
    [0, 1],
    [1, 2],
  ])
    s.add(
      tube(
        [
          lobes[a].slice(0, 3),
          lobes[a].slice(0, 3).map((v, i) => (v + lobes[b][i]) / 2 + 0.03),
          lobes[b].slice(0, 3),
        ],
        0.2,
        5,
        8,
      ),
      { tint: "#7a4fae" },
      0.003,
    );
  for (let i = 0; i < 34; i++) {
    const h = 1 - (i + 0.5) / 17;
    const w = Math.sqrt(1 - h * h) * 1.05;
    s.add(
      ball(Math.cos(i * 2.4) * w, h * 1.02, Math.sin(i * 2.4) * w, 0.06, 0.06, 0.06, 5),
      { tint: i % 3 ? "#d9a6d8" : "#f2c48a" },
      0,
    );
  }
}

// ---- the hall of bones, over the way in
const glows = [];
const shines = (x, y, z, r, c, k) =>
  glows.push(
    [x, y, z, r, ...new T.Color().setStyle(c, T.LinearSRGBColorSpace).multiplyScalar(k).toArray()].map(
      (v) => Math.round(v * 1e3) / 1e3,
    ),
  );
function plinth(into, x, z, wide, deep, turn, high) {
  const m = placed(x, 0, z, turn);
  const put = (g, look, line) => pack.group(into).add(g.applyMatrix4(m), look, line);
  put(box(wide + 0.3, 0.2, deep + 0.3, 0, 0.1), { tint: "#d9c6a4" }, 0.016);
  put(box(wide, high - 0.2, deep, 0, high / 2 + 0.08), { tint: "#efe1c6" }, 0.018);
  put(box(wide + 0.16, 0.1, deep + 0.16, 0, high), BRASS, 0.01);
  for (const e of [-1, 1])
    for (const q of [-1, 0, 1])
      shines(
        ...V(q * wide * 0.34, high + 0.12, e * deep * 0.42)
          .applyMatrix4(m)
          .toArray(),
        0.55,
        "#ffc070",
        0.55,
      );
  stops(x, z, turn, wide / 2 + 0.15, deep / 2 + 0.15, high);
}
const stand = (into, name, m, line) => pack.group(into).add(real(name).applyMatrix4(m), WARM, line);
{
  const [x, z, turn] = [-8.7, 19.4, -0.12];
  plinth("leap", x, z, 9.2, 2.7, turn, 0.8);
  stand("leap", "leap", placed(x, 1.7, z, turn, 7.2), 0.006);
  const m = placed(x, 0, z, turn);
  for (const [a, h] of [
    [-1.7, 5.3],
    [1.6, 5],
  ])
    pack
      .group("leap")
      .add(
        tube(
          [V(a, 0.8, 0).applyMatrix4(m), V(a, h / 2, 0).applyMatrix4(m), V(a, h, 0).applyMatrix4(m)],
          0.06,
          2,
          7,
        ),
        BRASS,
        0.008,
      );
  walk.solids.push([x, z, turn, 4.6, 0.9, 1.6, 6.6]);
}
{
  const [x, z, turn] = [7.1, 20.6, 2.85];
  plinth("run", x, z, 3.2, 5.4, turn, 0.8);
  stand("run", "run", placed(x, 0.35, z, turn, 3.8), 0.007);
  walk.solids.push([x, z, turn, 1.5, 2.5, 0.8, 7]);
}
{
  const [x, z, turn] = [-8.4, 28.6, -0.35];
  plinth("still", x, z, 4, 1.6, turn, 0.5);
  stand("still", "still", placed(x + 0.45, 0.5, z + 0.2, turn, 2.9), 0.005);
  walk.solids.push([x, z, turn, 2, 0.6, 0.5, 2.9]);
}
const FOX = new T.Matrix4().compose(
  V(0.2, 10, 19.4),
  new T.Quaternion().setFromEuler(new T.Euler(-0.52, 0.22, 0.16, "YXZ")),
  V(3.3, 3.3, 3.3),
);
stand("fox", "fox", FOX, 0.007);
/** The skin between its fingers, as triangles, and the edge it ends with. */
const skin = [];
{
  const { shoulder, elbow, wrist, ankle, middle, ring: fourth, little } = drawn.marks;
  for (const e of [-1, 1]) {
    const at = (p) => V(e * p[0], p[1], p[2]).applyMatrix4(FOX);
    const sag = (a, b, k, c) => at(a).lerp(at(b), 0.5).lerp(at(c), k);
    const fan = (points) => {
      const mid = points.reduce((n, p) => n.add(p), V(0, 0, 0)).divideScalar(points.length);
      points.forEach((p, i) => {
        for (const q of [mid, p, points[(i + 1) % points.length]])
          skin.push(...q.toArray().map((v) => Math.round(v * 1e3) / 1e3));
      });
    };
    const [w, s, el, an] = [wrist, shoulder, elbow, ankle].map(at);
    fan([
      w,
      ...middle.slice(1).map(at),
      sag(middle[3], fourth[3], 0.22, wrist),
      ...fourth.slice(1).reverse().map(at),
    ]);
    fan([
      w,
      ...fourth.slice(1).map(at),
      sag(fourth[3], little[3], 0.18, wrist),
      ...little.slice(1).reverse().map(at),
    ]);
    fan([w, ...little.slice(1).map(at), sag(little[3], ankle, 0.22, elbow), an, at([0.09, 0, -0.5]), s, el]);
    for (const [a, b, k, c] of [
      [middle[3], fourth[3], 0.22, wrist],
      [fourth[3], little[3], 0.18, wrist],
      [little[3], ankle, 0.22, elbow],
    ])
      pack
        .group("fox")
        .add(tube([at(a), sag(a, b, k, c), at(b)], 0.018, 6, 4), { tint: "#fff3df", kind: "glow" }, 0);
  }
}
{
  // What it hangs from: arches of iron over the way in.
  const s = pack.group("arches");
  const [wide, foot, high] = [12.6, 5.2, 9];
  const rows = [13.8, 25];
  const on = (k, q = 1) => [Math.cos(Math.PI * k) * wide * q, foot + Math.sin(Math.PI * k) * high * q];
  for (const z of rows) {
    const bow = (q, r) =>
      s.add(
        tube(
          [
            [-wide * q, 0, z],
            [-wide * q, foot * 0.6, z],
            ...Array.from({ length: 25 }, (_, i) => [...on(1 - i / 24, q), z]),
            [wide * q, foot * 0.6, z],
            [wide * q, 0, z],
          ],
          r,
          52,
          6,
        ),
        IRON,
        0.01,
      );
    bow(1, 0.12);
    bow(0.93, 0.055);
    for (let i = 1; i < 24; i++) {
      const [a, b] = [on(i / 24), on((i + (i % 2 ? 0.5 : -0.5)) / 24, 0.93)].map(([x, y]) => V(x, y, z));
      s.add(
        along(
          new T.CylinderGeometry(0.035, 0.035, a.distanceTo(b), 4, 1, true).translate(
            0,
            a.distanceTo(b) / 2,
            0,
          ),
          a,
          b,
        ),
        IRON,
        0,
      );
    }
    for (const e of [-1, 1]) {
      s.add(
        turned(
          [
            [0.62, 0],
            [0.62, 0.4],
            [0.42, 0.55],
            [0.3, 1.2],
            [0, 1.2],
          ],
          14,
        ).translate(e * wide * 0.965, 0, z),
        SAND,
        0.012,
      );
      walk.posts.push([e * wide * 0.965, z, 0.62]);
      s.add(ball(e * (wide - 1.2), 4.3, z, 0.26, 0.34, 0.26, 10), { tint: "#fff2d2", kind: "lamp" }, 0.01);
      s.add(new T.CylinderGeometry(0.03, 0.03, 1.2, 4).translate(e * (wide - 1.2), 5.1, z), IRON, 0);
      shines(e * (wide - 1.2), 4.3, z, 1.5, "#ffbf6a", 0.55);
    }
  }
  for (const k of [0.18, 0.34, 0.5, 0.66, 0.82])
    s.add(
      tube(
        [
          [...on(k), rows[0]],
          [...on(k), 19.4],
          [...on(k), rows[1]],
        ],
        0.07,
        2,
        6,
      ),
      IRON,
      0.008,
    );
  for (const [x, k] of [
    [0, 0.34],
    [0, 0.66],
    [1.6, 0.34],
    [-1.6, 0.66],
  ]) {
    const [a, b] = [V(x, x ? 0.36 : 0.3, x ? 0.28 : 0.1).applyMatrix4(FOX), V(...on(k), 19.4)];
    s.add(
      along(
        new T.CylinderGeometry(0.016, 0.016, a.distanceTo(b), 4, 1, true).translate(
          0,
          a.distanceTo(b) / 2,
          0,
        ),
        a,
        b,
      ),
      IRON,
      0,
    );
  }
}
for (const [x, z] of [
  [-12.6, 13.5 - 1.6],
  [12.4, 10.9],
  [-13.2, -13],
  [13.4, -13],
  [-10.5, -32],
  [10.5, -32],
]) {
  const s = pack.group("lamps");
  s.add(
    turned(
      [
        [0.2, 0],
        [0.2, 0.1],
        [0.07, 0.2],
        [0.055, 3.2],
        [0, 3.2],
      ],
      8,
    ).translate(x, 0, z),
    { tint: "#4b5868" },
    0.01,
  );
  s.add(ball(x, 3.45, z, 0.26, 0.3, 0.26, 10), { tint: "#fff2d2", kind: "lamp" }, 0.012);
  walk.posts.push([x, z, 0.2]);
}

// ---- the files
const skins = shape(
  skin,
  Array.from({ length: skin.length / 3 }, (_, i) => i),
);
pack.more.skin = Uint16Array.from(skins.getAttribute("position").array, (v) => Math.round((v + 16) * 1000));
const said = JSON.parse(readFileSync(`${SHAPES}/plate.json`, "utf8"));
pack.more.bones = Uint8Array.from(readFileSync(`${SHAPES}/plate-bones.bin`));
pack.write(`${assets}body/things.bin`, {
  nerves: [
    [
      [-4.6, UP + 10.5, HILL[1] + 4],
      [-6, UP + 3.6, HILL[1] + 5.2],
      [-7.6, 3.4, HILL[1] + 7],
      [-9.8, 0.3, HILL[1] + 8.8],
      [-13.5, 0.1, -29],
      [-15.2, 0.1, -24],
      [-16.8, 0.1, -15],
      nerves[0][0],
    ],
    ...nerves,
  ],
  flows,
  glows,
  square: { at: SQUARE, r: PLATE },
  heart: HEART.at.map((v, i) => Math.round((v + [1.3 * 1.3, 21 * 1.3, 3.3 * 1.3][i]) * 100) / 100),
  dna: [DNA[0], 0.9, DNA[1]],
  bubble: [DNA[0], 3.8, DNA[1], 3.38],
  white: WHITE,
  plate: said,
});

// The place itself: its ground, its sky and its trees. The tree, the sky and the towers are those of the geometry.
const from = open(`${assets}geometry/place.bin`);
const home = from.place.gates.find((g) => g.to === "square");
const GATE = { to: "biology", x: 1.6, z: 42.6, turn: Math.PI };
const moved = ([x, z, ...rest]) => [x - home.x + GATE.x, z - home.z + GATE.z, ...rest];
const ringOf = from.parts.find((p) => p.name === "gate");
const trees = [
  [-19.5, 33, 6.6], [19.6, 31, 7], [-18.6, 12.5, 6.4], [17.8, 11.5, 5.8], [-20, 3, 6.2], [20.4, 3.4, 6.6], [-20.2, -19, 7], [20.2, -20, 6.6],
  [-12.6, -36.5, 6.8], [13.2, -37, 6.4], [-19.6, -33, 6.4], [19.8, -33.5, 7.2], [-19, -48, 7], [19, -48, 6.8], [-12, 42, 6.4], [13.5, 41, 6.8],
]; // biome-ignore format: a list of trees
const tree = from.place.cards.map(([n]) => n).find((n) => n.startsWith("tree"));
for (const [x, z] of trees) walk.posts.push([x, z, 0.3]);
// Around the hill one walks at its foot.
for (let i = 0; i < 44; i++) {
  const a = (i / 44) * Math.PI * 2;
  const [x, z] = [HILL[0] + 12.4 * Math.sin(a), HILL[1] + 12.4 * Math.cos(a)];
  if (!(z > HILL[1] && Math.abs(x) < 3.4)) walk.posts.push([x, z, 0.95]);
}
for (const e of [-1, 1]) walk.boxes.push([e * 2.95, HILL[1] + 9.2, 0, 0.5, 3.5]);
walk.posts.push([HILL[0], HILL[1] - 1.2, 7]);
walk.solids.push([HILL[0], HILL[1], 0, 5.6, 5.6, UP, 30]);
const place = {
  boxes: { [tree]: from.place.boxes[tree] },
  cards: trees.map(([x, z, high]) => [tree, x, z, high]),
  numbers: [], cables: [], lamps: [], lights: [],
  towers: from.place.towers.map(([x, z, ...rest]) => [Math.round(x * 18) / 10, Math.round(z * 17) / 10 - 24, ...rest]),
  mood: {
    ...from.place.mood,
    sun: { ...from.place.mood.sun, dir: [-0.74, 0.44, 0.36], middle: [0, 0, -6], wide: 58, colour: [1.3, 1.06, 0.76], shade: [0.55, 0.57, 0.8] },
  },
  start: [0.6, 35.6, 0],
  walk,
  floor: { paint: ground, map: "plan", table: "plate", dry: true, side: 400 },
  gates: [{ ...GATE, stops: { boxes: home.stops.boxes.map(moved), solids: home.stops.solids.map(moved) } }],
  hole: from.place.hole,
}; // biome-ignore format: a list
const parts = [
  { ...ringOf, spots: [[GATE.x, 0, GATE.z, GATE.turn]] },
  sign("biology", "planks", ringOf, [GATE.x, 0, GATE.z, GATE.turn]),
];
console.log(
  `place.bin: ${Math.round(save(`${assets}body/place.bin`, { place, parts, rest: {} }) / 1000)} KB`,
);

// The plan, as a picture of how far everything is from what is paved.
const [W, H] = [1024, 2048];
const plan = Buffer.alloc(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const at = [
      COVERS[0] + ((i + 0.5) / W) * (COVERS[1] - COVERS[0]),
      COVERS[2] + ((j + 0.5) / H) * (COVERS[3] - COVERS[2]),
    ];
    plan[j * W + i] = Math.round(Math.min(1, Math.max(0, planned(at) / REACH / 2 + 0.5)) * 255);
  }
writeFileSync(`${SHAPES}/plan.gray`, plan);
