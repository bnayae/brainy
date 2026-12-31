import { Vector3 } from "three";
import { Charge, type ChargeOptions } from "../charge";
import { FINGERS, Hands, newHold, type Side } from "../hands";
import type { Bend } from "../motion";

/** The android: a ball of light grows between his hands with the amount, and he pushes it out in beats. */
export class PalmsCharge extends Charge {
  #hands: Hands;
  #hold = newHold();

  constructor(o: ChargeOptions) {
    super(o, 5);
    this.#hands = new Hands(o.body, o.tall);
  }
  protected setting(bend: Bend, w: number) {
    bend("Neck", 8, 0, 0, w);
    bend("Head", 9, 0, 0, w);
    bend("Spine1", 4, 0, 0, w);
  }
  protected pouring(bend: Bend, a: number) {
    const shake = this.o.calm() || a < 0.9 ? 0 : 0.4 * Math.sin(this.time * 38);
    bend("Hips", 8 + shake, 0, 0, a);
    bend("LeftUpLeg", -34, 6, 5, a);
    bend("LeftLeg", 36, 0, 0, a);
    bend("LeftFoot", -10, 0, -4, a);
    bend("RightUpLeg", 14, -10, -8, a);
    bend("RightLeg", 9, 0, 0, a);
    bend("RightFoot", -20, 0, 8, a);
    bend("Head", 4, 0, 0, a);
  }
  protected place(w: number, a: number) {
    const { body, tall, calm } = this.o;
    const high = body.at("Spine2").y;
    const size = 0.07 + 0.1 * this.share;
    const ball = this.out(0, high - 0.02, 0.3, v1);
    this.dial.at.copy(ball);
    const much = Math.max(w, a);
    if (much < 0.01) {
      this.ray.from.copy(ball);
      return;
    }
    // Towards the place while he pours: the hands go with it.
    const from = this.out(0, high + 0.06, 0.12, v2);
    const way = v3.copy(this.aim).sub(from).normalize();
    const flat = this.way(1, 0, 0, v4);
    const up = v5.crossVectors(way, flat).normalize();
    if (up.y < 0) up.negate();
    if (a > w) ball.copy(from).addScaledVector(way, 0.4 * tall);
    for (const side of ["Left", "Right"] as Side[]) {
      const s = side === "Left" ? 1 : -1;
      const h = this.#hold;
      if (a > w) {
        // Both palms out, one over the other.
        h.at
          .copy(ball)
          .addScaledVector(flat, s * 0.055 * tall)
          .addScaledVector(up, s * 0.02 * tall);
        h.along.copy(up).addScaledVector(flat, -s * 0.35);
        h.palm.copy(way);
      } else {
        h.at.copy(ball).addScaledVector(flat, s * (size + 0.035) * tall);
        this.way(-s * 0.1, 0.35, 0.9, h.along);
        h.palm.copy(flat).multiplyScalar(-s);
      }
      h.from = [0.075, 0, 0.012];
      this.way(s * 0.9, -0.7, -0.2, h.elbow);
      this.#hands.hold(side, h, much);
      for (const [i, f] of FINGERS.entries())
        this.#hands.bend(side, f, a > w ? [4, 8, 6] : [18, 24, 14], much, [8, 2, -5, -12][i]);
    }
    const { strokes: air } = this;
    if (!air) return;
    const beat = calm() ? 0 : Math.sin(this.time * 12) * 0.012;
    if (a > w) ball.addScaledVector(way, 0.09 * tall);
    air.ball(0, ball, (size * 2.3 + beat) * tall, much);
    const spin = calm() ? 0 : this.time;
    for (let i = 0; i < 2; i++) {
      v6.set(Math.sin(spin * 2 + i * 2), Math.cos(spin * 1.7 + i), 0.5).normalize();
      air.ring(i, ball, v6, (size * 1.25 + 0.03 * i) * tall, 0.009, much * 0.9);
    }
    this.ray.from.copy(ball);
    if (this.ray.much < 0.2 || calm()) return;
    // The beats: rings that run along the ray.
    for (let i = 0; i < 3; i++) {
      const k = (spin * 1.9 + i / 3) % 1;
      air.ring(2 + i, v6.copy(ball).lerp(this.aim, k), way, 0.12 + 0.24 * k, 0.018, Math.sin(k * Math.PI));
    }
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const [v4, v5, v6] = [new Vector3(), new Vector3(), new Vector3()];
