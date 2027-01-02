import { FINGERS, Hands, newHold } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";

/** Somebody was hit on the head by an apple, and only wonders. Whoever lets it fall moves `much`. */
export interface Wonder {
  /** From 0, nothing, to 1: a hand on the head, and the eyes go up. */
  much: number;
}
export class Ouch implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  readonly #o: Doer;
  readonly #w: Wonder;
  readonly #hands: Hands;
  readonly #hold = newHold();

  constructor(o: Doer, w: Wonder) {
    this.#o = o;
    this.#w = w;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  pose(bend: Bend) {
    const { much } = this.#w;
    bend("Spine", -5, 0, 4, much);
    bend("LeftUpLeg", -7, 0, 1, much);
    bend("LeftLeg", 10, 0, 0, much);
    this.look[0] = -6 * much;
    this.look[1] = -24 * much;
  }
  hold() {
    const { much } = this.#w;
    if (much <= 0) return;
    const { body, tall } = this.#o;
    const h = this.#hold;
    // On top of its own head, whoever it is, and seen from that body: its right is -x.
    const q = body.group.quaternion;
    body.joint("Head").getWorldPosition(h.at);
    h.at.add(h.elbow.set(-0.05, 0.215, 0.0).multiplyScalar(tall).applyQuaternion(q));
    h.along.set(0.9, -0.05, -0.2).normalize().applyQuaternion(q);
    h.palm.set(0.1, -1, 0).normalize().applyQuaternion(q);
    h.elbow.set(-0.85, 0.3, -0.1).normalize();
    h.from = [0.08, 0, 0.01];
    this.#hands.hold("Right", h, much);
    for (const f of FINGERS) this.#hands.bend("Right", f, [14, 18, 12], much);
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
