import * as T from "three";
import { type Corner, SPOT, TO } from "./corner";
import type { Craft } from "./craft";
import { Feat, FLIES, HELD, LETS, LIFT, OPEN, REACH, type Troupe } from "./feat";
import { whole } from "./solid";
import type { Point } from "./steps";

// Whoever plays throws an orange to the monkey, and it turns on the tip of its finger like a ball.

const WIDE = 0.2;
const TURNS = 0.35;
const SPINS = 2.8;
const SPARKS = ["#ffe9a8", "#ffd35c", "#fff6dc"] as const;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** Its finger, as the monkey sees it: on the side of whoever plays, and not before its own face. */
const FINGER = v(-0.37, 0.76, 0.2);
const OVER = 0.115;

const UP = [0.1, 1, 0.15] as const;

export class Spin extends Feat {
  readonly feat = "spin";
  readonly spot = SPOT;
  readonly near = new T.Vector3(SPOT[0], 0.85, 3.1);
  protected readonly next = { take: "grabs", throw: "throws" };
  readonly #corner: Corner;
  readonly #one: T.Group;
  #turned = 0;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, corner: Corner) {
    super(craft, calm, troupe);
    this.#corner = corner;
    this.#one = whole(craft, "orange", true);
    this.b.group.add(this.#one);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (["take", "grabs", "turns"].includes(now)) return "take" as const;
    return now === "throw" || now === "throws" ? ("toss" as const) : null;
  }
  override get under() {
    return this.b.now === "throw" ? { at: this.#one.position.clone(), wide: 0.7 } : null;
  }
  shot(upright: boolean): [Point, Point, number] {
    const [from, [x, y, z], fov] = this.#corner.shot(upright);
    return [from, [x, y + 0.1, z], fov];
  }
  protected goes() {
    const { b } = this;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    if (b.now === "grabs") ends(REACH + LIFT, "turns");
    else if (b.now === "turns") ends(TURNS, "throw");
    else if (b.now === "throws") {
      if (!ends(LETS + FLIES, "spins")) return;
      const { x, y, z } = this.#finger();
      b.spurt([x, y, z], 8, 0.8, 0.011, SPARKS);
    } else if (b.now === "spins") {
      this.got = true;
      ends(SPINS, "gone");
    }
  }
  /** Where the orange is on its finger. */
  #finger() {
    return this.#corner.out(FINGER.x, FINGER.y + OVER, FINGER.z + 0.03);
  }
  protected pose(dt: number) {
    const { b, load } = this;
    const { now } = b;
    const one = this.#one;
    const c = this.#corner;
    const m = c.monkey;
    one.visible = this.took;
    if (["turns", "throw", "throws", "spins"].includes(now)) this.faces = TO;
    if (now === "take") this.looks(this.from);
    else if (now === "grabs") {
      this.takes(one, WIDE, HELD, OPEN);
      this.looks(one.position);
    } else if (now === "turns" || now === "throw") {
      const sways = b.calm || now === "turns" ? 0 : Math.sin(b.t * 2.4) * 0.018;
      one.position.copy(this.mine([HELD[0], HELD[1] + sways, HELD[2]]));
      this.has("Right", one.position, 1, WIDE, OPEN.palm, OPEN.along);
      this.looks(c.out(0, 0.66, 0.2));
    } else if (now === "throws") {
      const flown = this.throws(one, this.#finger(), WIDE);
      one.rotation.set(0, flown * 7, 0.15);
    } else if (now === "spins" || now === "gone") {
      load.hands.Right.much = 0;
      this.rests();
      load.glad = 1;
      // It slows down, and then it lies on its lap.
      const down = now === "gone" ? 1 : this.part(SPINS - 0.5, 0.45);
      if (!b.calm) this.#turned += dt * 15 * (1 - 0.55 * b.part(0.3, SPINS - 0.6)) * (1 - down);
      one.position.copy(this.#finger().lerp(c.out(0, 0.3, 0.34), down));
      one.rotation.set(0, this.#turned, 0.15 + (b.calm ? 0 : 0.05 * Math.sin(b.t * 6) * (1 - down)));
      this.looks(b.t > 1.5 && now === "spins" ? null : one.position);
    }
    if (one.visible && now !== "gone") m.sees = one.position.clone();
    if (now === "throw" || now === "throws")
      m.plays = {
        left: FINGER.clone(),
        right: v(0.16, 0.3, 0.36),
        nod: 0.02,
        side: -0.2,
        tilt: 0,
        face: "open",
        palms: { left: UP },
      };
    else if (now === "spins" || now === "gone") {
      const down = now === "gone" ? 1 : this.part(SPINS - 0.5, 0.45);
      const small = b.calm ? 0 : 0.018 * (1 - down);
      m.plays = {
        left: FINGER.clone()
          .add(v(small * Math.sin(b.t * 6), 0, small * Math.cos(b.t * 6)))
          .lerp(v(-0.13, 0.28, 0.36), down),
        right: v(0.2, 0.2, 0.3).lerp(v(0.13, 0.28, 0.36), down),
        nod: -0.12 + 0.3 * down,
        side: -0.3 * (1 - down),
        tilt: 0.08 * (1 - down),
        face: "happy",
        palms: { left: UP },
        grips: { left: 0.05 },
      };
    } else m.plays = null;
  }
}
