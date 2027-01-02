import * as T from "three";
import { FINGERS, Hands, newHold } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";

/** What the pole does now. Whoever knocks with it writes here, and the body follows. */
export interface Knock {
  /** From 0, nobody has it, to 1, in both hands. */
  held: number;
  /** From 0, on the ice, to 1, as high as it goes before it knocks. */
  up: number;
}
const LONG = 1.95;
const THICK = 0.021;
/** As the body sees it, x to its left, y up and z ahead: where the hands are, and where the pole meets the ice. */
const MIDDLE = new T.Vector3(0.1, 1.02, 0.3);
const TIP = new T.Vector3(-0.66, 0.0, 0.62);
const WAY = TIP.clone().sub(MIDDLE).normalize();
/** How far the hands are from that middle, along the pole. */
const GRIPS = { Left: -0.2, Right: 0.2 } as const;
const OPEN = (64 * Math.PI) / 180;

/** Both hands hold a long pole, and its iron end knocks on the ice before the feet. */
export class Pole implements Doing {
  /** The end of the pole, and how it is turned: its length goes along y, up from the tip. */
  readonly tip = new T.Vector3();
  readonly turn = new T.Quaternion();
  readonly look: [number, number] = [0, 0];
  readonly #o: Doer;
  readonly #k: Knock;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };

  constructor(o: Doer, k: Knock) {
    this.#o = o;
    this.#k = k;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  /** Its arms hang freely only when it has no pole. */
  get ease() {
    return 1 - this.#k.held;
  }
  pose(bend: Bend) {
    const { held, up } = this.#k;
    const hit = held * (1 - up);
    bend("Spine", 5 * hit, -4 * held, 0, held);
    bend("Spine1", 5 * hit, -5 * held, 0, held);
    bend("Neck", 4 * hit, -6 * held, 0, held);
    this.look[0] = -14 * held;
    this.look[1] = 16 * held;
  }
  hold() {
    const { held, up } = this.#k;
    const { body, counted, tall } = this.#o;
    const { group } = body;
    const facing = group.getWorldQuaternion(new T.Quaternion());
    const middle = MIDDLE.clone().addScaledVector(WAY, -0.16 * up);
    const end = middle.clone().addScaledVector(WAY, TIP.distanceTo(MIDDLE));
    group.localToWorld(this.tip.copy(end));
    this.turn.setFromUnitVectors(UP, WAY.clone().negate()).premultiply(facing);
    if (counted) {
      counted.out(this.tip);
      this.turn.premultiply(new T.Quaternion().setFromAxisAngle(UP, counted.side()));
    }
    if (held <= 0) return;
    for (const side of ["Left", "Right"] as const) {
      const w = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      group.localToWorld(h.at.copy(middle).addScaledVector(WAY, GRIPS[side]));
      // The left hand comes from above and the right one from below, and both close around it.
      const palm = h.palm.set(-w * 0.9, side === "Left" ? -0.35 : 0.1, side === "Left" ? 0.2 : 0.5);
      palm.addScaledVector(WAY, -palm.dot(WAY)).normalize();
      const thumb = WAY.clone().negate();
      const round = side === "Left" ? h.along.crossVectors(thumb, palm) : h.along.crossVectors(palm, thumb);
      round.multiplyScalar(Math.sin(OPEN)).addScaledVector(thumb, Math.cos(OPEN)).applyQuaternion(facing);
      palm.applyQuaternion(facing);
      h.from = [0.074, 0.004, 0.028];
      h.elbow.set(0.95 * w, -0.45, -0.15).applyQuaternion(facing);
      this.#hands.hold(side, h, held);
      const rod = WAY.clone().applyQuaternion(facing);
      for (const f of FINGERS) this.#hands.wrap(side, f, h.at, rod, THICK * tall, held);
      this.#hands.lay(side, [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], held);
    }
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
const UP = new T.Vector3(0, 1, 0);

/** The pole as it is seen: wood, with an iron end. Its tip is at 0, and it goes up along y. */
export const poleShape = (): { wood: T.BufferGeometry; iron: T.BufferGeometry } => ({
  wood: new T.CylinderGeometry(THICK * 0.95, THICK, LONG - 0.14, 12).translate(
    0,
    0.14 + (LONG - 0.14) / 2,
    0,
  ),
  iron: new T.CylinderGeometry(THICK * 1.35, THICK * 0.5, 0.16, 12).translate(0, 0.08, 0),
});
