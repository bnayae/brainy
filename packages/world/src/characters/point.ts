import { Vector3 } from "three";
import { FINGERS, Hands, newHold } from "./hands";
import type { Bend } from "./motion";
import type { Doer, Doing } from "./strike";

/** What somebody points at. Whoever asks for it moves these, and the body follows. */
export interface Aim {
  /** In the world. */
  at: Vector3;
  /** From 0, the arm hangs, to 1. */
  much: number;
  /** Where the tip of the finger is now, for whoever draws something from there. */
  tip: Vector3;
}

/** The right arm goes up and one finger points, whoever it is, also while the legs run. */
export class Point implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  readonly #o: Doer;
  readonly #aim: Aim;
  readonly #hands: Hands;
  readonly #holds = newHold();

  constructor(o: Doer, aim: Aim) {
    this.#o = o;
    this.#aim = aim;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  pose(bend: Bend) {
    const { much } = this.#aim;
    bend("Spine2", -5, 0, 0, much);
    bend("Neck", -8, 0, 0, much);
    this.look[1] = -14 * much;
  }
  hold() {
    const { at, much, tip } = this.#aim;
    const { body, counted, tall } = this.#o;
    const finger = body.joint("RightHandIndex3");
    if (much > 0) {
      const h = this.#holds;
      const shoulder = body.joint("RightArm").getWorldPosition(v1);
      v2.copy(at);
      const way = h.along.copy(counted?.in(v2) ?? v2).sub(shoulder);
      // An arm goes up in front of the body, and not behind it or through the head.
      body.group.getWorldDirection(v3);
      way.y = Math.min(way.y, Math.hypot(way.x, way.z) * 1.5);
      way.normalize().addScaledVector(v3, Math.max(0, 0.35 - way.dot(v3)));
      way.normalize();
      h.at.copy(shoulder).addScaledVector(way, 0.72 * tall);
      h.palm.set(0, -1, 0).addScaledVector(v3, 0.2);
      h.from = [0.17, 0.02, 0];
      h.elbow.crossVectors(v3, UP).multiplyScalar(0.55).addScaledVector(UP, -0.85);
      this.#hands.hold("Right", h, much);
      for (const f of FINGERS) this.#hands.bend("Right", f, f === "Index" ? [3, 3, 2] : [66, 88, 52], much);
      this.#hands.lay("Right", [0.66, 0.5, 0.56], [0.74, -0.2, 0.64], much);
    }
    finger.getWorldPosition(tip);
    counted?.out(tip);
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
const UP = new Vector3(0, 1, 0);
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
