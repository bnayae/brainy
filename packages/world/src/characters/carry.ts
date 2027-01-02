import { Quaternion, Vector3 } from "three";
import { FINGERS, Hands, newHold, type Side } from "./hands";
import { type Bend, clamp } from "./motion";
import type { Doer, Doing } from "./strike";

type At = readonly [x: number, y: number, z: number];
/** What one hand holds. Whoever has the thing moves it, and the hand goes to it. */
export interface Grip {
  /** From 0, the arm hangs, to 1. */
  much: number;
  /** The middle of what it holds, in the world. */
  at: Vector3;
  /** From the wrist to the knuckles, and out of the palm, as the body sees it: to its left, up, and ahead. */
  along: At;
  palm: At;
  /** Half as wide as it is. */
  round: number;
  /** When it is a handle, the way that it points, as the body sees it. The hand closes around it. */
  rod: At | null;
}
/** What somebody does with both hands while it stands. */
export interface Load {
  readonly hands: Readonly<Record<Side, Grip>>;
  /** How far it bends down to something before it, and goes into its knees: from 0 to 1, and below 0 it leans back. */
  lean: number;
  low: number;
  /** Degrees to its left. */
  twist: number;
  /** What it looks at, in the world. */
  eyes: Vector3 | null;
  /** From 0 to 1. */
  glad: number;
  /** How far the mouth is open, from 0 to 1. Less than 0: as it likes. */
  mouth: number;
}
const grip = (w: number): Grip => ({
  much: 0,
  at: new Vector3(),
  along: [0, 0.3, 1],
  palm: [-w, 0, 0],
  round: 0.1,
  rod: null,
});
export const newLoad = (): Load => ({
  hands: { Left: grip(1), Right: grip(-1) },
  lean: 0,
  low: 0,
  twist: 0,
  eyes: null,
  glad: 0,
  mouth: -1,
});

const SIDES = ["Left", "Right"] as const;
/** Where the eyes are in a body that isn't taller than life. */
const EYES = 1.53;
/** How far apart the way of a hand is from the handle that it holds. */
const OPEN = (64 * Math.PI) / 180;

/** Both hands take things, hold them and let go of them, whoever it is. */
export class Carry implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly #o: Doer;
  readonly #load: Load;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };

  constructor(o: Doer, load: Load) {
    this.#o = o;
    this.#load = load;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  /** The arms hang as they like until they hold something. */
  get ease() {
    const { Left, Right } = this.#load.hands;
    return 1 - Math.max(Left.much, Right.much);
  }
  /** A point as the body sees it (to its left, up, ahead, as large as life) in the world. */
  out([x, y, z]: At, to = new Vector3()): Vector3 {
    this.#o.body.group.localToWorld(to.set(x, y, z));
    return this.#o.counted?.out(to) ?? to;
  }
  /** In the world: so far before the lips, and so much higher. */
  lips(ahead: number, up = 0): Vector3 {
    const { body, counted } = this.#o;
    const at = body.lips();
    v1.set(0, up, ahead).applyQuaternion(body.joint("Head").getWorldQuaternion(q));
    at.add(v1);
    return counted?.out(at) ?? at;
  }
  /** A direction of the world, as the body sees it. */
  way(to: Vector3): At {
    v1.copy(to).applyQuaternion(this.#o.body.group.getWorldQuaternion(q).invert());
    return [v1.x, v1.y, v1.z];
  }
  pose(bend: Bend) {
    const { lean, low, twist, eyes, glad } = this.#load;
    const knee = low * 46;
    bend("Hips", 20 * lean, 0, 0);
    for (const s of SIDES) {
      bend(`${s}UpLeg`, -20 * lean - knee, 0, 0);
      bend(`${s}Leg`, knee * 1.9, 0, 0);
      bend(`${s}Foot`, -knee * 0.9, 0, 0);
    }
    bend("Spine", 9 * lean, twist * 0.3, 0);
    bend("Spine1", 9 * lean, twist * 0.3, 0);
    bend("Spine2", 7 * lean, twist * 0.4, 0);
    bend("Neck", -12 * lean, 0, 0);
    const { mood } = this.#o.motion;
    mood.smile = Math.max(mood.smile, glad);
    if (!eyes) {
      this.look[0] = this.look[1] = 0;
      return;
    }
    v1.copy(eyes);
    const at = this.#o.body.group.worldToLocal(this.#o.counted?.in(v1) ?? v1);
    const far = Math.hypot(at.x, at.z);
    this.look[0] = clamp((Math.atan2(at.x, at.z) * 180) / Math.PI - twist, -62, 62);
    this.look[1] = clamp((-Math.atan2(at.y - EYES, far) * 180) / Math.PI - 22 * lean, -48, 44);
  }
  hold() {
    const { body, tall, counted } = this.#o;
    if (this.#load.mouth >= 0) body.mouth(this.#load.mouth);
    const facing = body.group.getWorldQuaternion(q);
    for (const side of SIDES) {
      const g = this.#load.hands[side];
      if (g.much <= 0) continue;
      const h = this.#holds[side];
      const w = side === "Left" ? 1 : -1;
      h.at.copy(g.at);
      counted?.in(h.at);
      h.palm.set(...g.palm);
      h.elbow.set(0.75 * w, -0.65, -0.25).applyQuaternion(facing);
      if (g.rod) {
        const way = v1.set(...g.rod).normalize();
        h.palm.addScaledVector(way, -h.palm.dot(way)).normalize();
        if (side === "Left") h.along.crossVectors(way, h.palm);
        else h.along.crossVectors(h.palm, way);
        h.along.multiplyScalar(Math.sin(OPEN)).addScaledVector(way, Math.cos(OPEN));
        h.from = [0.074, 0.004, 0.022 + g.round / tall / 2];
      } else {
        h.along.set(...g.along);
        h.from = [0.088, 0.004, 0.024 + g.round / tall];
      }
      h.along.applyQuaternion(facing);
      h.palm.applyQuaternion(facing);
      this.#hands.hold(side, h, g.much);
      // Around a handle, or around something round: then the fingers close until they lie on it.
      const rod = g.rod
        ? v1.set(...g.rod).applyQuaternion(facing)
        : v1.crossVectors(h.palm, h.along).normalize();
      for (const f of FINGERS) this.#hands.wrap(side, f, h.at, rod, g.round, g.much);
      if (g.rod) this.#hands.lay(side, [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], g.much);
      else this.#hands.lay(side, [0.42, 0.72, 0.55], [0.6, 0.35, 0.72], g.much);
    }
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
const v1 = new Vector3();
const q = new Quaternion();
