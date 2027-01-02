import { Color, Matrix4, Quaternion, Vector3 } from "three";
import type { Body } from "./body";
import { FINGERS, Hands, newHold, type Side } from "./hands";
import type { Bend, Motion, Over } from "./motion";

/** What a character is given to do something with its whole body. */
export interface Doer {
  body: Body;
  motion: Motion;
  /** How much bigger than life it is. */
  tall: number;
  /** Its body may be counted from another side than the world (Player.send): this brings a point there, and back. */
  counted?: { in(p: Vector3): Vector3; out(p: Vector3): Vector3; side(): number };
  /** Who does the heavy work for it, if somebody does. Its body lies beside the one of the character, unseen. */
  helper?: { body: Body; color: string; inked: boolean; calm(): boolean };
}
/** Something that a character does while it stands, and that a place brings along. */
export interface Doing extends Over {
  /** Where it looks: degrees to its left, and down. */
  readonly look: [number, number];
  dispose(): void;
}
/** Where a hammer strikes, and how far it is. Whoever has the metal moves these, and the body follows. */
export interface Blow {
  /** Where the head lands, in the world. */
  at: Vector3;
  /** From 0, not held, to 1, in both hands. */
  there: number;
  /** From 0, carried in front of the chest, to 1, ready to strike. */
  swing: number;
  /** From 0, on the metal, to 1, over the shoulder. */
  up: number;
  /** How bright the light of the sparks is now, from 0 to 1. */
  flash: number;
}

/** The hammer as it was made (model/greek.py): its handle is along x, and its head lies across it, along z. */
export const HEAD: readonly [number, number, number] = [0.3, 0.09, 0];
/** From the middle of the head to the face that strikes. */
export const FACE = 0.165;
/** Where the hands are on the handle: the right one is closer to the head. */
export const GRIPS: Record<Side, number> = { Right: 0.078, Left: -0.068 };
/** Half as thick as the handle, there. */
const THICK = 0.0235;
const MIDDLE = (GRIPS.Right + GRIPS.Left) / 2;

/** Both hands hold a hammer, and it comes down where it should, whoever holds it. */
export class Strike implements Doing {
  /** Where the hammer is now, for whoever draws it: the middle of its head, and how it is turned. */
  readonly head = new Vector3();
  readonly turn = new Quaternion();
  readonly look: [number, number] = [0, 0];
  readonly #o: Doer;
  readonly #blow: Blow;
  readonly #size: number;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };

  constructor(o: Doer, blow: Blow, size: number) {
    this.#o = o;
    this.#blow = blow;
    this.#size = size / o.tall;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }

  /** Until it holds the hammer its arms hang freely. */
  get ease() {
    return this.#blow.there > 0 ? 0 : 1;
  }
  pose(bend: Bend) {
    const { there, swing, up } = this.#blow;
    const w = there * swing;
    const hit = 1 - up;
    // The body winds up to its right side, and falls after the hammer: the back, the shoulders and the knees go down with it.
    bend("Hips", 15 * hit - 4 * up, -14 * up + 4 * hit, 0, w);
    bend("LeftUpLeg", -40 * hit - 16 * up, 6, 4, w);
    bend("LeftLeg", 40 * hit + 18 * up, 0, 0, w);
    bend("LeftFoot", -16 * hit - 6 * up, 0, 0, w);
    bend("RightUpLeg", 4 * up - 4 * hit, -14, -8, w);
    bend("RightLeg", 14 * up + 26 * hit, 0, 0, w);
    bend("RightFoot", -14 * up - 6 * hit, -4, 5, w);
    bend("Spine", 9 * hit - 5 * up, -9 * up, 0, w);
    bend("Spine1", 9 * hit - 5 * up, -10 * up, 0, w);
    bend("Spine2", 8 * hit - 3 * up, -9 * up, 0, w);
    bend("Neck", -13 * hit + 4 * up, 20 * up + 3 * hit, 0, w);
    bend("Head", -15 * hit + 4 * up, 20 * up + 5 * hit, 0, w);
    // The eyes stay on the metal.
    this.look[1] = 10 * there + 6 * w;
    this.#o.motion.mood.focus = Math.max(this.#o.motion.mood.focus, 0.7 * w);
  }

  hold() {
    const { at, there, swing, up } = this.#blow;
    const { group } = this.#o.body;
    const long = (HEAD[0] - MIDDLE) * this.#size;
    // Everything is counted as the body sees it: x to its left, y up, z ahead.
    const { counted } = this.#o;
    v1.copy(at);
    const land = group.worldToLocal(counted?.in(v1) ?? v1);
    land.y += FACE * this.#size;
    const down = v2.set(land.x, 0.14 * land.z, land.z).normalize();
    const low = v3.copy(land).addScaledVector(down, -long);
    // The hammer goes round over the shoulder, and not straight up.
    const way = down
      .lerp(UP, up * (1 - up) * 2)
      .lerp(OVER, up * up)
      .normalize();
    const mid = v4
      .copy(low)
      .lerp(RISES, 2 * up * (1 - up))
      .lerp(HIGH, up * up);
    way.lerp(ACROSS, 1 - swing).normalize();
    mid.lerp(CHEST, 1 - swing);
    // Across the handle, up and down when it lands: that is how the head lies.
    const axis = v5.crossVectors(way, LEFT).normalize();
    const flat = v6.crossVectors(axis, way);
    m.makeBasis(way, flat, axis);
    const facing = group.getWorldQuaternion(q);
    this.turn.setFromRotationMatrix(m).premultiply(facing);
    group.localToWorld(this.head.copy(mid).addScaledVector(way, long));
    if (counted) {
      counted.out(this.head);
      this.turn.premultiply(q2.setFromAxisAngle(HIGHER, counted.side()));
    }
    if (there <= 0) return;
    if (this.#blow.flash > 0.01) this.#o.body.glow(at, this.#blow.flash * 1.3, WARM);
    for (const side of ["Left", "Right"] as const) {
      const w = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      const grip = (GRIPS[side] - MIDDLE) * this.#size;
      group.localToWorld(h.at.copy(mid).addScaledVector(way, grip));
      // The palms look at each other, and the fingers go round the handle.
      const palm = h.palm.set(-w, -0.25, 0);
      palm.addScaledVector(way, -palm.dot(way)).normalize();
      const round = side === "Left" ? h.along.crossVectors(way, palm) : h.along.crossVectors(palm, way);
      round.multiplyScalar(Math.sin(OPEN)).addScaledVector(way, Math.cos(OPEN)).applyQuaternion(facing);
      palm.applyQuaternion(facing);
      h.from = [0.074, 0.004, 0.028];
      h.elbow
        .set(0.95 * w, -0.2, -0.1)
        .lerp(v7.set(0.95 * w, -0.1, 0.45), swing * up)
        .applyQuaternion(facing);
      this.#hands.hold(side, h, there);
      const rod = v7.copy(way).applyQuaternion(facing);
      for (const f of FINGERS) this.#hands.wrap(side, f, h.at, rod, THICK * this.#size * this.#o.tall, there);
      this.#hands.lay(side, [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], there);
    }
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
const WARM = new Color("#ffab4d");
const OPEN = (64 * Math.PI) / 180;
const LEFT = new Vector3(1, 0, 0);
const UP = new Vector3(-0.1, 1, 0.1);
/** Behind the right shoulder. */
const OVER = new Vector3(-0.16, 0.66, -0.75);
/** Beside the right shoulder, so that the arms don't hide the face. */
const HIGH = new Vector3(-0.24, 1.43, 0.0);
const RISES = new Vector3(-0.12, 1.5, 0.44);
const ACROSS = new Vector3(-0.62, 0.74, 0.22);
const CHEST = new Vector3(0, 1.02, 0.27);
const [v1, v2, v3, v4, v5, v6, v7] = Array.from({ length: 7 }, () => new Vector3()) as [
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
];
const [q, q2] = [new Quaternion(), new Quaternion()];
const HIGHER = new Vector3(0, 1, 0);
const m = new Matrix4();
