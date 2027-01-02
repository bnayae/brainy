import * as T from "three";
import type { Craft } from "./craft";
import { Limbs } from "./cutouts";
import { Spring } from "./limbs";
import type { Monkey } from "./monkey";
import { SIZE } from "./puppet";

// The monkey of the apple van hangs by one hand from the edge of what is open, as in the painting, and beside it hangs the
// basket where it keeps what it took. Both swing a little, each around what it hangs on.

/** As the painting has them (model/stall/cam.py): where its hand holds on, and where what it sits with is. */
const HOLDS = new T.Vector3(1.014, 3.583, 1.36);
const SITS = new T.Vector3(0.646, 2.4, 1.458);
const HOOK = new T.Vector3(1.212, 3.565, 1.4);
/** From where its hook hangs to the ground of the basket, and how large a point of its painting is. */
const DOWN = 0.96;
const WIDE = 1 / (5.57 * 240.4);
/** From here down its front was cut out once more. */
const FRONT = 620 / 1300;
/** Where it hangs, and the middle of its ground. */
const [TOP, FOOT] = [
  [0.53, 0.02],
  [0.5, 0.985],
] as const;

export class Hangs {
  /** What the monkey took lies there. */
  readonly basket = new T.Vector3(HOOK.x + 0.03, HOOK.y - DOWN + 0.25, HOOK.z);
  readonly #monkey: Monkey;
  readonly #calm: boolean;
  readonly #goes = new Spring([0, 0], 0.5, 0.09);
  /** The basket, and its front edge, which is before what lies in it. */
  readonly #limbs: readonly Limbs[];
  readonly #craft: Craft;
  #time = 0;
  constructor(craft: Craft, calm: boolean, monkey: Monkey) {
    this.#calm = calm;
    this.#monkey = monkey;
    this.#craft = craft;
    monkey.group.scale.setScalar(SIZE);
    craft.add(monkey.group);
    this.#limbs = [new Limbs(craft, 1, 2.8), new Limbs(craft, 1, 3.5)];
    this.step(0, false);
  }
  /** `busy`: somebody throws something to it, or waits for something, so it holds still. */
  step(dt: number, busy: boolean) {
    this.#time += dt;
    const t = this.#time;
    const g = this.#goes;
    g.soft = busy ? 0.3 : 0.09;
    if (!this.#calm && dt > 0) {
      // What it does with its hand goes through it up to what it holds on to.
      g.push([0, this.#monkey.pulls * dt * -0.22]);
      g.step(dt, [(busy ? 0.01 : 0.035) * Math.sin(t * 0.63), (busy ? 0.03 : 0.05) * Math.sin(t * 0.47 + 1)]);
    }
    const [front = 0, side = 0] = this.#calm ? [0, 0] : g.now;
    const { group } = this.#monkey;
    const turn = new T.Quaternion().setFromEuler(new T.Euler(-front, 0, side));
    group.quaternion.copy(turn);
    group.position.copy(SITS).sub(HOLDS).applyQuaternion(turn).add(HOLDS);
    this.#monkey.goes.set(g.fast[1] ?? 0, g.fast[0] ?? 0);
    this.#monkey.holds = HOLDS.clone().sub(SITS).divideScalar(SIZE);
    const swings = this.#calm ? 0 : 0.03 * Math.sin(t * 1.3) + side * 0.5;
    const to = (down: number) =>
      this.#craft.group.localToWorld(
        new T.Vector3(HOOK.x + Math.sin(swings) * down, HOOK.y - Math.cos(swings) * down, HOOK.z),
      );
    // Without turning with it, since it only looks there.
    this.#monkey.keeps.copy(this.basket).sub(group.position).divideScalar(SIZE);
    this.#craft.group.updateWorldMatrix(true, false);
    this.#limbs.forEach((l, i) => {
      const of = ([x, y]: readonly [number, number]) => [x, i ? (y - FRONT) / (1 - FRONT) : y] as const;
      l.begin();
      l.put({
        cut: i ? "front" : "basket",
        from: to(0),
        to: to(DOWN),
        a: of(TOP),
        b: of(FOOT),
        scale: WIDE,
        near: i ? 0.3 : 0,
      });
      l.done();
    });
  }
}
