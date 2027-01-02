import * as T from "three";
import { ease, upto1 } from "./bench";
import type { Crate } from "./crate";
import { apple, blush } from "./fruits";
import { Crowd, chance, joined, thing, toned } from "./inked";
import { made, metals } from "./metal";
import { Monkey } from "./monkey";
import { Star } from "./star";

// The cart with the apples: an awning over a tray on two wheels, and before it the open box (crate.ts) with a cloth over it.
// A small monkey sits on the edge of the awning, and takes some of the apples from under the cloth.

type At = readonly [x: number, y: number, z: number];
/** The awning: its front edge, how wide it is, and its back. */
const EDGE = { y: 2.42, z: 1.3, half: 1.75 } as const;
const BACK = { y: 2.95, z: -0.55 } as const;
const SEAT = [0.62, EDGE.y + 0.05, EDGE.z - 0.06] as const;
const BASKET = [1.27, EDGE.y + 0.1, EDGE.z - 0.24] as const;
const SIZE = 1.02;
const STRIPES = 12;
/** First one sees all of them, then the cloth comes down, and then the monkey begins. */
const SEEN = 1.7;
const COVERS = 0.65;
const AIR = 0.62;
/** Each comes so long after the one before, and all of them together take no longer than that. */
const NEXT = 0.2;
const ALL = 2.1;
/** So many are seen in the basket. */
const HEAP = 9;
/** When one didn't see it, some look out of the basket, and not as many as there are. */
const SOME = 4;
const MOST = 64;
const APPLE = 0.27;

export interface CartLook {
  /** Another name is another box, and it begins again. */
  name: string;
  /** How many the monkey takes while one looks on. Null: it took them before one came. */
  takes: number | null;
  /** How much of the box the cloth covers, from its upper edge down: from 0 to 1. */
  cloth: number;
}

/** Red and white squares, with a hem. */
function squares(craft: Crate["craft"]): T.Texture {
  const W = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#f4ead8";
    c.fillRect(0, 0, W, W);
    const n = 8;
    const s = W / n / 2;
    c.fillStyle = "rgb(178 44 50 / 0.55)";
    for (let i = 0; i < n; i++) {
      c.fillRect(i * s * 2, 0, s, W);
      c.fillRect(0, i * s * 2, W, s);
    }
    // The threads of the cloth, and where it is worn.
    for (let i = 0; i < W; i += 3) {
      c.fillStyle = i % 2 ? "rgb(70 20 40 / 0.07)" : "rgb(255 255 255 / 0.1)";
      c.fillRect(0, i, W, 1);
      c.fillRect(i, 0, 1, W);
    }
    c.strokeStyle = "#8e2430";
    c.lineWidth = 9;
    c.strokeRect(2, 2, W - 4, W - 4);
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
/** A cloth of one by one that hangs from its upper edge, with soft folds over what is under it. */
const draped = () => {
  const g = new T.PlaneGeometry(1, 1, 26, 18).translate(0, -0.5, 0);
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    const edge = Math.min(1, (0.5 - Math.abs(x)) * 9);
    const fold = 0.022 * Math.sin(x * 31 + y * 3) + 0.02 * Math.sin(y * 24 + x * 9);
    // At its sides it falls over the rim.
    at.setZ(i, fold * edge - 0.1 * (1 - edge) ** 2);
  }
  g.computeVertexNormals();
  return toned(g, "#ffffff");
};
const awning = () => {
  const parts: T.BufferGeometry[] = [];
  const wide = (EDGE.half * 2) / STRIPES;
  const long = Math.hypot(BACK.y - EDGE.y, BACK.z - EDGE.z);
  const lean = Math.atan2(BACK.y - EDGE.y, EDGE.z - BACK.z);
  for (let i = 0; i < STRIPES; i++) {
    const color = i % 2 ? "#f3e9da" : "#b9303a";
    const x = -EDGE.half + wide * (i + 0.5);
    parts.push(
      toned(
        new T.BoxGeometry(wide, 0.035, long)
          .rotateX(lean)
          .translate(x, (EDGE.y + BACK.y) / 2, (EDGE.z + BACK.z) / 2),
        color,
      ),
      // The edge that hangs down ends round under each stripe.
      toned(new T.BoxGeometry(wide, 0.15, 0.03).translate(x, EDGE.y - 0.07, EDGE.z), color),
      toned(
        new T.CylinderGeometry(wide / 2, wide / 2, 0.03, 12, 1, false, 0, Math.PI)
          .rotateX(Math.PI / 2)
          .rotateZ(-Math.PI / 2)
          .translate(x, EDGE.y - 0.145, EDGE.z),
        color,
      ),
    );
  }
  return joined(parts);
};
const wheel = (x: number) => {
  const z = 0.25;
  const r = 0.44;
  return [
    made("wood", new T.TorusGeometry(r, 0.045, 8, 30), [x, r + 0.04, z], [0, Math.PI / 2, 0], "#c58a63"),
    made("steel", new T.TorusGeometry(r + 0.045, 0.014, 6, 30), [x, r + 0.04, z], [0, Math.PI / 2, 0]),
    made("brass", new T.CylinderGeometry(0.075, 0.075, 0.13, 14), [x, r + 0.04, z], [0, 0, Math.PI / 2]),
    ...[0, 1, 2, 3].map((i) =>
      made(
        "wood",
        new T.BoxGeometry(0.035, r * 2, 0.05),
        [0, 0, 0],
        [(i * Math.PI) / 4, 0, 0],
        "#b0764f",
      ).translate(x, r + 0.04, z),
    ),
  ];
};
const TRAY = { y: 0.98, z: 0.28, half: 1.5, deep: 0.62 } as const;
const wood = () => {
  const { y, z, half, deep } = TRAY;
  const box = (w: number, h: number, d: number, at: At, turn: At = [0, 0, 0], tone = "#c99472") =>
    made("wood", new T.BoxGeometry(w, h, d), at, turn, tone);
  return joined([
    box(half * 2, 0.07, deep * 2, [0, y - 0.1, z]),
    box(half * 2 + 0.08, 0.26, 0.05, [0, y, z + deep], [-0.12, 0, 0], "#ffffff"),
    box(half * 2 + 0.08, 0.26, 0.05, [0, y, z - deep], [0.12, 0, 0]),
    ...[-1, 1].map((e) => box(0.05, 0.26, deep * 2, [e * (half + 0.02), y, z], [0, 0, e * -0.1])),
    ...[-1, 1].flatMap((e) => [
      box(0.075, EDGE.y, 0.075, [e * (half - 0.03), EDGE.y / 2, z + deep + 0.06], [0, 0, 0], "#a5745a"),
      box(0.075, BACK.y, 0.075, [e * (half - 0.03), BACK.y / 2, z - deep - 0.02], [0, 0, 0], "#a5745a"),
      // The handles that one pushes it with.
      box(0.06, 0.06, 0.8, [e * (half - 0.2), y - 0.16, z - deep - 0.35], [0.16, 0, 0]),
    ]),
    box(EDGE.half * 2, 0.07, 0.07, [0, EDGE.y - 0.03, EDGE.z - 0.05], [0, 0, 0], "#a5745a"),
    ...wheel(-half - 0.14),
    ...wheel(half + 0.14),
  ]);
};
const basket = () =>
  joined([
    made("wood", new T.CylinderGeometry(0.25, 0.19, 0.24, 20, 1, true), [0, 0.12, 0], [0, 0, 0], "#ffd9a0"),
    made("wood", new T.CylinderGeometry(0.19, 0.19, 0.02, 20), [0, 0.01, 0], [0, 0, 0], "#c99a68"),
    ...[0, 1, 2, 3].map((i) =>
      made(
        "wood",
        new T.TorusGeometry(0.2 + i * 0.0175, 0.016, 6, 26),
        [0, 0.03 + i * 0.066, 0],
        [Math.PI / 2, 0, 0],
        i % 2 ? "#e8b67c" : "#fff0cf",
      ),
    ),
  ]);

const M = new T.Matrix4();
const E = new T.Euler();
const P = new T.Vector3();
const S = new T.Vector3();
const Q = new T.Quaternion();

export class AppleCart {
  readonly #crate: Crate;
  readonly #calm: boolean;
  readonly #monkey: Monkey;
  readonly #cloth = new T.Group();
  readonly #sheet: T.Group;
  readonly #roll: T.Group;
  /** Those that are on their way, and those that lie in the basket. */
  readonly #taken: Crowd;
  #look: CartLook | null = null;
  #time = 0;
  #covers = 0;

  constructor(crate: Crate, calm: boolean) {
    this.#crate = crate;
    this.#calm = calm;
    const { craft } = crate;
    const map = metals(craft);
    craft.add(thing(craft, wood(), { map, line: 0.0013 }));
    craft.add(thing(craft, awning(), { line: 0.0014 }));
    craft.add(thing(craft, basket(), { map, both: true, line: 0.0011 }), ...BASKET);
    const fruit = { shine: 0.9, map: blush(craft), line: 0.0011 };
    const heap = new Crowd(craft, apple(), 44, fruit);
    for (let i = 0; i < 44; i++) {
      const [row, at] = [Math.floor(i / 11), i % 11];
      const s = 0.27;
      E.set(chance(i) * 2, chance(i + 50) * 6, chance(i + 90) * 2);
      M.makeRotationFromEuler(E)
        .scale(S.set(s, s, s))
        .setPosition(
          -1.34 + at * 0.268 + (row % 2) * 0.05,
          TRAY.y + 0.06 + 0.05 * Math.sin(i * 2.3) + (row === 1 || row === 2 ? 0.07 : 0),
          TRAY.z - 0.42 + row * 0.27,
        );
      heap.set(i, M);
    }
    heap.done(44);
    craft.group.add(heap.group);
    this.#taken = new Crowd(craft, apple(), MOST, fruit);
    craft.group.add(this.#taken.group);
    this.#monkey = new Monkey(craft, calm);
    this.#monkey.group.scale.setScalar(SIZE);
    craft.add(this.#monkey.group, ...SEAT);
    if (crate.hand instanceof Star) crate.hand.friend.copy(this.#monkey.hand);
    const cloth = { map: squares(craft), both: true, line: 0 };
    this.#sheet = thing(craft, draped(), cloth);
    this.#roll = thing(craft, toned(new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2), "#ffffff"), {
      ...cloth,
      line: 0.0012,
    });
    this.#cloth.add(this.#sheet, this.#roll);
    crate.lid.add(this.#cloth);
    craft.solid(0, 0.25, 3.5, 1.7);
  }
  show(look: CartLook) {
    if (this.#look?.name !== look.name) {
      this.#time = 0;
      // What was taken before one came isn't seen: the cloth is there from the beginning.
      this.#covers = look.takes === null ? 1 : 0;
    }
    this.#look = look;
  }
  /** Who sits on the awning, and where its basket is. */
  get monkey() {
    return this.#monkey;
  }
  readonly basket = new T.Vector3(BASKET[0], BASKET[1] + 0.2, BASKET[2]);
  /** The box is covered, and the monkey has all that it wanted. */
  get ready() {
    return this.#calm || this.#time > this.#ends;
  }
  #gap(takes: number) {
    return Math.min(NEXT, ALL / takes);
  }
  get #ends() {
    const takes = this.#look?.takes ?? 0;
    return takes ? SEEN + COVERS + takes * this.#gap(takes) + AIR : 0;
  }
  step(dt: number, on: boolean, me: readonly [x: number, z: number] | null) {
    const look = this.#look;
    if (!look) return;
    // It begins once somebody is there to see it.
    if (on || this.#time > 0) this.#time += dt;
    const t = this.#calm ? 99 : this.#time;
    const takes = look.takes ?? 0;
    const starts = SEEN + COVERS;
    const goal = takes && t < SEEN ? 0 : look.cloth;
    const by = this.#calm ? 1 : dt / COVERS;
    this.#covers =
      goal > this.#covers ? Math.min(goal, this.#covers + by) : Math.max(goal, this.#covers - by);
    this.#drape();
    const gap = takes ? this.#gap(takes) : 0;
    const crate = this.#crate;
    const { hand } = crate;
    const to = new T.Vector3(...BASKET);
    let n = 0;
    const seen = look.takes === null ? SOME : Math.min(takes, MOST);
    for (let i = 0; i < seen; i++) {
      const k = look.takes === null ? 1 : upto1((t - starts - i * gap) / AIR);
      if (k <= 0) continue;
      const lies = i % HEAP;
      // Only the last ones are seen in the basket.
      if (k >= 1 && i < seen - HEAP) continue;
      const a = (lies / HEAP) * Math.PI * 2 * 2;
      const r = lies ? 0.06 + 0.09 * chance(lies) : 0;
      P.set(to.x + Math.cos(a) * r, to.y + 0.17 + 0.07 * chance(lies + 7), to.z + Math.sin(a) * r);
      if (k < 1) {
        // Out from under the upper edge of the cloth.
        const { wide, high, over } = crate.size;
        const from = crate.craft.group.worldToLocal(
          crate.lid.localToWorld(S.set((chance(i + 3) - 0.5) * wide * 0.7, high / 2, over)).clone(),
        );
        const e = ease(k);
        P.lerpVectors(from, P.clone(), e);
        P.y += Math.sin(Math.PI * k) * 0.55;
      }
      const size = APPLE * (0.55 + 0.45 * Math.min(1, k * 5));
      Q.setFromEuler(E.set(i * 1.3 + k * 5, i, k * 3));
      this.#taken.set(n++, M.compose(P, Q, S.setScalar(size)));
    }
    this.#taken.done(n);
    const gives = hand instanceof Star ? hand.gives : 0;
    const waits = hand.does === "share";
    this.#monkey.do(
      gives >= 1
        ? "eats"
        : waits || gives > 0
          ? "waits"
          : takes && t > starts - 0.2 && t < this.#ends - 0.2
            ? "takes"
            : "sits",
    );
    this.#monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - SEAT[0]) / 3)) : 0);
  }
  #drape() {
    const { wide, high, over } = this.#crate.size;
    const much = this.#covers;
    this.#cloth.visible = much > 0.01;
    if (!this.#cloth.visible) return;
    const w = wide + 0.3;
    const h = (high + 0.28) * much;
    this.#cloth.position.set(0, high / 2 + 0.16, over + 0.03);
    this.#sheet.scale.set(w, h, 1);
    // What doesn't cover it is rolled up at its lower edge.
    const r = much > 0.985 ? 0 : 0.035 + 0.06 * Math.sqrt(1 - much);
    this.#roll.visible = r > 0;
    this.#roll.scale.set(w + 0.03, Math.max(r, 1e-3), Math.max(r, 1e-3));
    this.#roll.position.set(0, -h, r * 0.7);
  }
}
