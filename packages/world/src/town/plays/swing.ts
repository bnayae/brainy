import * as T from "three";
import type { Craft } from "./craft";
import { hose } from "./fruits";
import { joined, thing } from "./inked";
import { Spring } from "./limbs";
import { made, metals } from "./metal";
import type { Monkey } from "./monkey";
import { ease, upto1 } from "./steps";
import type { Van } from "./van";

// Where the monkey lives at a van: a small swing that hangs from the edge of what is open. As long as the van is shut it sits
// on the roof, and when the side goes up it lets itself down with it.

/** In the middle of it, and how far its ropes are from there. */
const X = 0.36;
const ROPES = 0.235;
/** Its seat, and where the monkey sits on the roof. */
const SEAT = 1.97;
const ROOF = [X, 2.385, 0.63] as const;
const SIZE = 1.02;
/** So high over the seat it holds on to the rope. */
const HOLDS = 0.87;
/** It hangs there from a hook: where the monkey keeps what it took. */
const KEEPS = [0.97, 2.27] as const;
const TAN = "#ecd2a0";

const seat = (high: number) =>
  joined([
    made("wood", new T.BoxGeometry(ROPES * 2 + 0.11, 0.035, 0.2), [0, -0.02, 0.02], [0, 0, 0], "#c98f62"),
    ...[-1, 1].flatMap((e) => [
      hose(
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
      hose(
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
    hose(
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
    const comes = this.#calm ? (open > 0.5 ? 1 : 0) : ease(upto1((open - 0.42) / 0.5));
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
    m.group.position.set(ROOF[0], ROOF[1], ROOF[2]).lerp(at, way);
    m.group.position.z += Math.sin(Math.PI * way) * 0.22;
    m.group.position.y += Math.sin(Math.PI * way) * 0.1;
    m.group.rotation.x = -front * way;
    m.group.rotation.z = side * way;
    m.goes.set(g.fast[1] ?? 0, g.fast[0] ?? 0);
    m.holds = comes > 0.25 ? new T.Vector3(ROPES + 0.01, HOLDS, 0) : null;
    m.rides = comes > 0.02 && comes < 0.9;
  }
}
