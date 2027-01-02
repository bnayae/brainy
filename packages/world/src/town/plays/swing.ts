import * as T from "three";
import type { Craft } from "./craft";
import { joined, thing } from "./inked";
import { Spring } from "./limbs";
import { made, metals } from "./metal";
import type { Monkey } from "./monkey";
import { ease, upto1 } from "./steps";
import { BOX, SACK, type Van } from "./van";

// Where the monkey lives at a van: a small swing that hangs from the edge of what is open. When the side goes up one finds it
// inside, on the fruit, and it takes hold of both ropes and swings out.

/** In the middle of it, and how far its ropes are from there. */
const X = 0.36;
const ROPES = 0.235;
/** Its seat, and where the monkey sits as long as the van is shut. */
const SEAT = 1.97;
const INSIDE = [X, 1.4, 0.72] as const;
const SIZE = 1.02;
/** So high over the seat it holds on to the rope. */
const HOLDS = 0.87;
/** It hangs there from a hook: where the monkey keeps what it took. */
const KEEPS = [0.97, 2.27] as const;
/** Lighter than the cloth of a sack. */
const TAN = "#fff0cf";

const cord = (points: readonly (readonly [number, number, number])[], r: number, tone: string, n: number) =>
  made(
    "rope",
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), n, r, 8),
    [0, 0, 0],
    [0, 0, 0],
    tone,
  );
const seat = (high: number) =>
  joined([
    made("wood", new T.BoxGeometry(ROPES * 2 + 0.11, 0.035, 0.2), [0, -0.02, 0.02], [0, 0, 0], "#c98f62"),
    ...[-1, 1].flatMap((e) => [
      cord(
        [
          [e * ROPES, -0.05, 0.02],
          [e * ROPES, high * 0.5, 0.01],
          [e * ROPES, high, 0],
        ],
        0.0095,
        TAN,
        6,
      ),
      // A knot under the seat, and one at the hook.
      cord(
        [
          [e * ROPES, -0.085, 0.02],
          [e * ROPES, -0.045, 0.02],
        ],
        0.026,
        TAN,
        2,
      ),
    ]),
  ]);
const basket = (high: number) =>
  joined([
    made("wood", new T.CylinderGeometry(0.225, 0.17, 0.22, 20, 1, true), [0, 0.11, 0], [0, 0, 0], "#f0c083"),
    made("wood", new T.CylinderGeometry(0.17, 0.17, 0.02, 18), [0, 0.01, 0], [0, 0, 0], "#b98a58"),
    ...[0, 1, 2, 3].map((i) =>
      made(
        "wood",
        new T.TorusGeometry(0.178 + i * 0.016, 0.015, 6, 24),
        [0, 0.03 + i * 0.062, 0],
        [Math.PI / 2, 0, 0],
        i % 2 ? "#d79f62" : "#ffe0b0",
      ),
    ),
    // Its handle goes over it, and hangs on a hook.
    cord(
      [
        [-0.222, 0.2, 0],
        [-0.19, 0.4, 0],
        [0, 0.52, 0],
        [0.19, 0.4, 0],
        [0.222, 0.2, 0],
      ],
      0.016,
      "#c58f58",
      16,
    ),
    made("steel", new T.CylinderGeometry(0.008, 0.008, high - 0.5, 6), [0, 0.5 + (high - 0.5) / 2, 0]),
  ]);

/** On the ground beside the van: a box of slats, and an open sack. What lies in them is the van's (van.ts). */
const beside = () => {
  const parts: T.BufferGeometry[] = [];
  const slat = (w: number, h: number, d: number, x: number, y: number, z: number, tone: string) =>
    parts.push(made("wood", new T.BoxGeometry(w, h, d), [x, y, z], [0, 0, 0], tone));
  const [w, h, d] = [0.66, 0.34, 0.46];
  for (const e of [-1, 1]) {
    for (const f of [-1, 1]) slat(0.05, h, 0.05, e * (w / 2 - 0.04), h / 2, f * (d / 2 - 0.04), "#9c7a5c");
    for (let i = 0; i < 3; i++) {
      const y = h * (0.17 + 0.33 * i);
      slat(w, h * 0.26, 0.022, 0, y, e * (d / 2), "#d2b18e");
      slat(0.022, h * 0.26, d, e * (w / 2), y, 0, "#c4a17c");
    }
  }
  slat(w - 0.03, 0.03, d - 0.03, 0, h * 0.5, 0, "#6e5240");
  const box = joined(parts.map((p) => p.rotateY(-0.16).translate(BOX[0], 0, BOX[1])));
  // It is round and heavy below, and its edge is rolled back.
  const side = [
    [0.02, 0.005],
    [0.2, 0.01],
    [0.255, 0.09],
    [0.245, 0.22],
    [0.2, 0.33],
    [0.19, 0.37],
    [0.225, 0.395],
    [0.215, 0.43],
    [0.17, 0.42],
    [0.15, 0.34],
  ].map(([r, y]) => new T.Vector2(r, y));
  const sack = new T.LatheGeometry(side, 22);
  const at = sack.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const fold = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 7 + at.getY(i) * 9);
    at.setXYZ(i, x * fold, at.getY(i), z * fold);
  }
  sack.computeVertexNormals();
  return joined([box, made("rope", sack, [SACK[0], 0, SACK[1]], [0, 0, 0], "#f4e2c4")]);
};

export class Swing {
  /** What the monkey took lies there. */
  readonly basket = new T.Vector3(KEEPS[0], KEEPS[1] + 0.17, 0);
  readonly #van: Van;
  readonly #monkey: Monkey;
  readonly #calm: boolean;
  readonly #seat: T.Group;
  readonly #basket: T.Group;
  readonly #high: number;
  /** How far it swings: to the front, and to the side. */
  readonly #goes = new Spring([0, 0], 0.42, 0.09);
  #time = 0;

  constructor(craft: Craft, calm: boolean, van: Van, monkey: Monkey) {
    this.#van = van;
    this.#calm = calm;
    this.#monkey = monkey;
    const map = metals(craft);
    craft.add(thing(craft, beside(), { map, both: true, line: 0.0012 }));
    craft.solid((BOX[0] + SACK[0]) / 2, BOX[1], 1.1, 0.5);
    // Where its hooks are once it is open.
    const open = van.hook(X);
    this.#high = open.y - SEAT;
    this.#seat = craft.add(thing(craft, seat(this.#high), { map, line: 0.0012 }));
    this.#basket = craft.add(thing(craft, basket(open.y - KEEPS[1]), { map, both: true, line: 0.0011 }));
    this.basket.z = open.z;
    monkey.group.scale.setScalar(SIZE);
    craft.add(monkey.group);
    this.step(0, false);
  }
  /** `busy`: somebody throws something to it, or waits for something, so it holds still. */
  step(dt: number, busy: boolean) {
    this.#time += dt;
    const { open } = this.#van;
    const m = this.#monkey;
    const comes = this.#calm ? (open > 0.5 ? 1 : 0) : ease(upto1((open - 0.5) / 0.45));
    const hook = this.#van.edge(X);
    const g = this.#goes;
    g.soft = busy ? 0.75 : 0.09;
    if (!this.#calm && dt > 0) {
      // Once it is down it swings out, and a little push now and then keeps it going.
      const t = this.#time;
      const wants = busy ? [0, 0] : [0.05 * Math.sin(t * 0.63), 0.035 * Math.sin(t * 0.47 + 1)];
      g.step(dt, wants);
      if (comes > 0 && comes < 1 && open > 0.42) g.push([0.9 * dt, 0]);
    }
    const [front = 0, side = 0] = this.#calm ? [0, 0] : g.now;
    const s = this.#seat;
    s.visible = this.#basket.visible = open > 0.45;
    const at = new T.Vector3(
      hook.x + Math.sin(side) * this.#high,
      hook.y - Math.cos(front) * this.#high,
      hook.z + Math.sin(front) * this.#high,
    );
    s.position.copy(at);
    s.rotation.set(-front, 0, side);
    const k = Math.max(0.05, upto1((open - 0.45) / 0.3));
    s.scale.set(1, k, 1);
    s.position.y = hook.y - (hook.y - at.y) * k;
    const b = this.#van.edge(KEEPS[0]);
    this.#basket.position.set(b.x, b.y - (this.#high + SEAT - KEEPS[1]), b.z);
    this.#basket.rotation.z = this.#calm ? 0 : 0.03 * Math.sin(this.#time * 1.3) + side * 0.4;
    const way = Math.min(1, comes);
    m.group.position.set(INSIDE[0], INSIDE[1], INSIDE[2]).lerp(at, way);
    m.group.position.z += Math.sin(Math.PI * way) * 0.12;
    m.group.position.y += Math.sin(Math.PI * way) * 0.06;
    m.group.rotation.x = -front * way;
    m.group.rotation.z = side * way;
    m.group.visible = open > 0.12;
    m.goes.set(g.fast[1] ?? 0, g.fast[0] ?? 0);
    m.holds = comes > 0.25 ? new T.Vector3(ROPES + 0.01, HOLDS, 0) : null;
    m.rides = comes > 0.02 && comes < 0.9;
  }
}
