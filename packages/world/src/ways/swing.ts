import { Matrix4, Quaternion, Vector3 } from "three";
import { FINGERS, Hands, newHold } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";
import { FACE, LONG } from "./hammer";
import { soft } from "./kit";

/** One hand and a hammer. Whoever has the thing to strike moves these, and the body follows. */
export interface Blow {
  /** Where the hammer hangs, and where it lands: the middle of its head, and the point that its face meets. */
  hangs: Vector3;
  lands: Vector3;
  /** From 0, the arm is free, to 1, it holds. */
  there: number;
  /** From 0, an open hand, to 1, closed around the handle. */
  shut: number;
  /** From 1, at the hook, to 0, carried. */
  hook: number;
  /** From 0 to 1: up and back, then forward onto it, and back to rest. */
  up: number;
  fall: number;
  back: number;
}
/** Where the wrist is, where the elbow falls and what the palm looks at (x to the left, y up, z ahead), and how far the wrist is cocked to the thumb, in degrees. */
interface Pose {
  wrist: Vector3;
  elbow: Vector3;
  palm: Vector3;
  cock: number;
}
type Three = [number, number, number];
const pose = (wrist: Three, elbow: Three, palm: Three, cock: number): Pose => ({
  wrist: new Vector3(...wrist),
  elbow: new Vector3(...elbow),
  palm: new Vector3(...palm),
  cock,
});
const between = (a: Pose, b: Pose, k: number): Pose => ({
  wrist: a.wrist.clone().lerp(b.wrist, k),
  elbow: a.elbow.clone().lerp(b.elbow, k),
  palm: a.palm.clone().lerp(b.palm, k),
  cock: a.cock + (b.cock - a.cock) * k,
});
const REST = pose([-0.25, 0.97, 0.25], [-0.5, -1, -0.5], [1, -0.1, 0.1], 4);
const UP = pose([-0.36, 1.43, -0.02], [-1, -0.15, 0.35], [0.95, 0.1, 0.25], 14);
const OVER = pose([-0.27, 1.45, 0.3], [-0.9, -0.45, 0.2], [1, 0, 0.1], 10);
const HIT = pose([-0.2, 1.1, 0.5], [-0.55, -1, -0.1], [1, -0.05, 0], 6);
/** The handle lies across the palm, this far from the way of the knuckles. */
const OPEN = (62 * Math.PI) / 180;
/** From the wrist to the middle of what is held: along the hand, to the thumb, and out of the palm. */
const FROM = [0.078, 0.004, 0.032] as const;

/**
 * The right hand strikes with a hammer. The hand goes on from the forearm as a real one does, and the hammer follows the
 * hand and never the other way, so the wrist is never broken, whoever holds it.
 */
export class Swing implements Doing {
  readonly look: [number, number] = [0, 0];
  /** Where the middle of the grip is now, and how the hammer is turned, in the world. */
  readonly grip = new Vector3();
  readonly turn = new Quaternion();
  readonly #o: Doer;
  readonly #blow: Blow;
  readonly #hands: Hands;
  readonly #hold = newHold();
  readonly #arm: [upper: number, lower: number];

  constructor(o: Doer, blow: Blow) {
    this.#o = o;
    this.#blow = blow;
    this.#hands = new Hands(o.body, o.tall);
    const long = (a: string, b: string) => o.body.at(a).distanceTo(o.body.at(b)) * o.tall;
    this.#arm = [long("RightArm", "RightForeArm"), long("RightForeArm", "RightHand")];
    o.motion.over = this;
  }

  /** The body winds up to its right, and goes after the hammer. */
  pose(bend: Bend) {
    const { there, up, fall, back } = this.#blow;
    const [wind, hit] = [up * (1 - fall), fall * (1 - back)];
    const w = soft(0, 1, there);
    for (const n of ["Spine", "Spine1", "Spine2"])
      bend(n, 4.5 * hit - 2.5 * wind, 9 * hit - 9 * wind, -1.5 * wind, w);
    bend("Neck", 2 * wind - 4 * hit, 9 * wind - 8 * hit, 0, w);
    bend("Head", 3 * wind - 5 * hit, 12 * wind - 12 * hit, 0, w);
    bend("LeftArm", 10 * hit - 16 * wind, 0, -5 * wind, w);
    bend("LeftForeArm", -26 * wind - 8 * hit, 0, 0, w);
    bend("RightShoulder", 0, -5 * hit, -5 * wind, w);
  }
  hold() {
    const { there, shut, hook, up, fall, back, hangs, lands } = this.#blow;
    let p = REST;
    if (fall > 0) {
      const hit = this.#aim(this.#seen(lands), FACE);
      p = between(between(UP, OVER, fall), between(OVER, hit, fall), fall);
      p = between(p, REST, back);
    } else if (up > 0) p = between(REST, UP, up);
    if (hook > 0) p = between(p, this.#aim(this.#seen(hangs), 0), hook);
    const h = this.#hand(p);
    this.grip.copy(h.grip);
    this.turn.setFromRotationMatrix(
      m.makeBasis(new Vector3().crossVectors(h.handle, h.front), h.handle, h.front),
    );
    const { counted } = this.#o;
    if (counted) {
      counted.out(this.grip);
      this.turn.premultiply(q.setFromAxisAngle(HIGHER, counted.side()));
    }
    if (there <= 0) return;
    const o = this.#hold;
    o.at.copy(h.grip);
    o.along.copy(h.along);
    o.palm.copy(h.palm);
    o.from = FROM;
    o.elbow.copy(h.elbow);
    this.#hands.hold("Right", o, there);
    FINGERS.forEach((f, i) => {
      this.#hands.bend("Right", f, [20 + (32 + i * 4) * shut, 24 + 50 * shut, 14 + 34 * shut], there);
    });
    this.#hands.lay("Right", [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], there * shut);
  }

  /** A point of the world, as the body counts it. */
  #seen(p: Vector3) {
    return this.#o.counted?.in(v.copy(p)) ?? p;
  }
  /** What a pose comes to, as the body counts it: the hand, and the hammer in it. */
  #hand(p: Pose) {
    const { body, tall } = this.#o;
    const facing = body.group.getWorldQuaternion(new Quaternion());
    const wrist = body.group.localToWorld(p.wrist.clone());
    const elbow = p.elbow.clone().applyQuaternion(facing);
    const shoulder = new Vector3().setFromMatrixPosition(body.joint("RightArm").matrixWorld);
    const [a, b] = this.#arm;
    const way = wrist.clone().sub(shoulder);
    const far = Math.min(way.length(), (a + b) * 0.985);
    way.normalize();
    wrist.copy(shoulder).addScaledVector(way, far);
    const along = (a * a - b * b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    const side = elbow.clone().addScaledVector(way, -elbow.dot(way)).normalize();
    const at = shoulder.clone().addScaledVector(way, along).addScaledVector(side, out);
    const fore = wrist.clone().sub(at).normalize();
    const palm = p.palm.clone().applyQuaternion(facing);
    palm.addScaledVector(fore, -palm.dot(fore)).normalize();
    const cock = (p.cock * Math.PI) / 180;
    const hand = fore
      .clone()
      .multiplyScalar(Math.cos(cock))
      .addScaledVector(new Vector3().crossVectors(fore, palm), Math.sin(cock));
    const thumb = new Vector3().crossVectors(hand, palm);
    const [c, s] = [Math.cos(OPEN), Math.sin(OPEN)];
    return {
      along: hand,
      palm,
      elbow,
      handle: hand.clone().multiplyScalar(c).addScaledVector(thumb, s),
      front: hand.clone().multiplyScalar(s).addScaledVector(thumb, -c),
      grip: wrist
        .addScaledVector(hand, FROM[0] * tall)
        .addScaledVector(thumb, FROM[1] * tall)
        .addScaledVector(palm, FROM[2] * tall),
    };
  }
  /** Moves the wrist until the head, or its face, is where it should be. */
  #aim(to: Vector3, face: number): Pose {
    const { group } = this.#o.body;
    const p: Pose = { ...HIT, wrist: HIT.wrist.clone() };
    let best = p.wrist.clone();
    let near = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 24 && near > 0.004; i++) {
      const h = this.#hand(p);
      const miss = to.clone().sub(h.grip).addScaledVector(h.handle, -LONG).addScaledVector(h.front, -face);
      if (miss.length() < near) {
        near = miss.length();
        best = p.wrist.clone();
      }
      p.wrist.copy(group.worldToLocal(group.localToWorld(p.wrist.clone()).addScaledVector(miss, 0.45)));
    }
    p.wrist.copy(best);
    return p;
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
const m = new Matrix4();
const q = new Quaternion();
const v = new Vector3();
const HIGHER = new Vector3(0, 1, 0);
