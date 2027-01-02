import { Matrix4, Quaternion, Vector3 } from "three";
import type { Folk, Glance } from "./folk";

/** How tall it is in the street, and the ball that its face lies on. */
export const LOOK = { tall: 1.5, grain: 6, gloss: 0.35 };
export const FACE = { bone: "head", at: [0, 0.845, 0], size: [0.172, 0.172, 0.172], wide: 1.14 } as const;
/** When somebody blinks: closed for a moment, now and then, and never by a beat. */
export const blink = (t: number, seed = 0, open: Glance = 0): Glance => {
  const q = (t + seed * 1.7) % 7.3;
  const since = Math.min(...[1.1, 4.4, 4.75].map((x) => (q < x ? 9 : q - x)));
  return since < 0.05 || (since > 0.11 && since < 0.16) ? 3 : since < 0.12 ? 4 : open;
};

const ease = (from: number, to: number, dt: number, quick: number) =>
  to + (from - to) * Math.exp(-dt * quick);
const at = new Vector3();
/** From how its right hand hangs to how it says stop: the fingers up, the thumb to the head, and the palm ahead. */
const STOP = (() => {
  const d = new Vector3(-0.036, -0.127, 0.016).normalize();
  const u = new Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize();
  const hangs = new Matrix4().makeBasis(d, u, new Vector3().crossVectors(d, u));
  const [up, thumb] = [new Vector3(-0.16, 1, 0.12).normalize(), new Vector3(1, 0.16, 0).normalize()];
  const stop = new Matrix4().makeBasis(up, thumb, new Vector3().crossVectors(up, thumb));
  return new Quaternion().setFromRotationMatrix(stop.multiply(hangs.transpose()));
})();
const [turned, home] = [new Quaternion(), new Quaternion()];

/** How the patrol moves: it glides on its wheels, pushes off to the side, and holds up a hand. */
export class Patrol {
  readonly folk: Folk;
  #t = 0;
  #stroke = 0;
  #speed = 0;
  #signal = 0;
  #lean = 0;
  #rolled = 0;
  /** The feelers go on moving for a while after the head stopped. */
  #feel = { x: 0, v: 0, z: 0, w: 0 };
  constructor(folk: Folk) {
    this.folk = folk;
  }
  #stop(up: number) {
    const [hand, arm] = ["handR", "elbowR"].map((n) => this.folk.bones.get(n));
    if (!hand || !arm) return;
    this.folk.group.getWorldQuaternion(home).invert();
    arm.getWorldQuaternion(turned).premultiply(home).invert().multiply(STOP);
    hand.quaternion.slerp(turned, up);
  }
  /** `speed` in metres a second, `turn` how fast it turns, in radians, `signal` whether the hand is up, and where it looks. */
  step(dt: number, { speed = 0, turn = 0, signal = false, look = 0 }) {
    const f = this.folk;
    this.#t += dt;
    const was = this.#speed;
    this.#speed = ease(was, speed, dt, 5);
    this.#signal = ease(this.#signal, signal ? 1 : 0, dt, 9);
    this.#lean = ease(this.#lean, turn, dt, 6);
    const v = Math.min(1, this.#speed / 4);
    this.#stroke += dt * (3.1 + this.#speed * 0.55) * Math.min(1, this.#speed * 1.4);
    this.#rolled += (dt * this.#speed) / (0.031 * f.tall);
    const [t, s] = [this.#t, this.#stroke];
    const breath = Math.sin(t * 1.9);
    f.straight();
    f.glance(blink(t, 1, look > 0.15 ? 1 : look < -0.15 ? 2 : 0));
    // Which leg pushes: first to the side and back, then it comes in under the body again.
    const push = (side: number) => Math.max(0, Math.sin(s + (side > 0 ? 0 : Math.PI))) * v;
    const sway = Math.sin(s + Math.PI / 2) * v;
    f.bend("hips", 0.1 * v, sway * 0.12, -sway * 0.07 - this.#lean * 0.1);
    f.bend("chest", 0.05 + 0.3 * v + breath * 0.008, -sway * 0.24, sway * 0.09 - this.#lean * 0.06);
    f.bend("neck", -0.05 * v, 0, 0);
    f.bend("head", -0.3 * v + breath * 0.012, sway * 0.16 + look, Math.sin(t * 0.8) * 0.025 * (1 - v));
    for (const side of [1, -1]) {
      const k = side > 0 ? "L" : "R";
      const p = push(side);
      const on = push(-side);
      const [hip, knee] = [-0.1 - 0.34 * v - 0.2 * on + p * 0.75, 0.12 + 0.62 * v + 0.16 * on - p * 0.45];
      const out = side * (0.05 + 0.1 * v + p * 0.34);
      f.bend(`leg${k}`, hip, side * p * 0.35, out);
      f.bend(`knee${k}`, knee, 0, 0);
      // The boots stay flat, whatever the leg does.
      f.bend(`foot${k}`, -hip - knee - 0.1 * v, side * 0.34, -out + sway * 0.07);
      // The arms swing against the legs, and hang a little away from the body.
      const swing = Math.sin(s + (side > 0 ? 0 : Math.PI)) * v;
      const up = side < 0 ? this.#signal : 0;
      f.bend(
        `arm${k}`,
        (-swing * 0.75 - 0.18 * v) * (1 - up),
        0,
        side * (0.1 + 0.16 * v + breath * 0.01) * (1 - up) - up * 1.3,
      );
      f.bend(
        `elbow${k}`,
        (-0.32 - 0.62 * v - Math.max(0, swing) * 0.4) * (1 - up) - up * 0.1,
        0,
        -up * (0.72 + 0.03 * Math.sin(t * 7)),
      );
      f.bend(`hand${k}`, -0.1 * (1 - up), side * 0.95 * (1 - up));
      if (up > 0.01) this.#stop(up);
      for (const w of ["front", "back"]) f.bend(`${w}${k}`, this.#rolled % (Math.PI * 2));
    }
    // A feeler is a soft stalk: it stays behind when the head goes, and swings back.
    const q = this.#feel;
    const jerk = (this.#speed - was) / Math.max(dt, 1e-3);
    q.v += (-q.x * 120 - q.v * 7 + jerk * 1.1) * dt;
    q.w += (-q.z * 120 - q.w * 7 - turn * 9) * dt;
    q.x += q.v * dt;
    q.z += q.w * dt;
    for (const side of [1, -1])
      f.bend(
        side > 0 ? "feelL" : "feelR",
        Math.max(-0.5, Math.min(0.5, q.x)) + Math.sin(t * 2.3 + side) * 0.05,
        0,
        Math.max(-0.5, Math.min(0.5, q.z)) + Math.sin(t * 1.7 + side * 2) * 0.06 + sway * 0.1,
      );
    // It stands on whichever wheel is lowest.
    const hips = f.bones.get("hips");
    if (!hips) return;
    f.group.updateMatrixWorld(true);
    let low = 9;
    for (const n of ["frontL", "backL", "frontR", "backR"]) {
      const wheel = f.bones.get(n);
      if (wheel) low = Math.min(low, f.group.worldToLocal(at.setFromMatrixPosition(wheel.matrixWorld)).y);
    }
    hips.position.y += 0.031 - low;
  }
}
