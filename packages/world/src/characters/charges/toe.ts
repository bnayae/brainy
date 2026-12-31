import { Vector3 } from "three";
import { Charge, type ChargeOptions } from "../charge";
import { type Bend, ease } from "../motion";

const UP = new Vector3(0, 1, 0);

/** The runner: her toe draws a ring in the water that fills up with light, and then she kicks it out in one long stream. */
export class ToeCharge extends Charge {
  constructor(o: ChargeOptions) {
    super(o, 4);
  }
  protected setting(bend: Bend, w: number) {
    // The toe goes round with the dial.
    const [x, z] = [Math.sin(this.turned * 0.55), Math.cos(this.turned * 0.55)];
    bend("Neck", 12, 0, 0, w);
    bend("Head", 14, 0, 0, w);
    bend("Spine", 6, 0, 5, w);
    bend("RightUpLeg", -16 + 9 * z, 0, -20 + 7 * x, w);
    bend("RightLeg", 14 - 6 * z, 0, 0, w);
    bend("RightFoot", 24, 0, 0, w);
    bend("LeftLeg", 8, 0, 0, w);
    bend("LeftUpLeg", -6, 0, 3, w);
    bend("LeftArm", 0, 0, 34 + 4 * x, w);
    bend("RightArm", 0, 0, -34 + 4 * x, w);
  }
  protected pouring(bend: Bend, a: number) {
    const s = this.o.calm() ? 0 : Math.sin(this.time * 7);
    bend("Spine", -9, 0, 3 * s, a);
    bend("Spine2", -5, 0, 0, a);
    bend("Head", 10, 0, 0, a);
    bend("RightUpLeg", -60 + 2 * s, 0, 2 * s, a);
    bend("RightLeg", 6, 0, 0, a);
    bend("RightFoot", 26, 0, 0, a);
    bend("LeftUpLeg", -10, 0, 0, a);
    bend("LeftLeg", 16, 0, 0, a);
    bend("LeftFoot", -6, 0, 0, a);
    bend("LeftArm", -14, 0, 56 + 5 * s, a);
    bend("RightArm", 12, 0, -56 + 5 * s, a);
  }
  protected place(w: number, a: number) {
    const { motion, calm, tall } = this.o;
    const toe = motion.at("RightToeBase", v1);
    this.ray.from.copy(toe).addScaledVector(this.way(0, 0.1, 1, v2), 0.09 * tall);
    const much = Math.max(w, a);
    const here = this.out(0, 0.03, 0, v3);
    this.dial.at.copy(here);
    if (much < 0.01) return;
    const [air, spin] = [this.strokes, calm() ? 0 : this.time];
    const wide = 0.5 + 0.35 * this.share;
    // The whole ring is there from the start, and the light runs along it as far as the amount.
    air?.ring(0, here, UP, wide, 0.01, much * 0.6);
    air?.ring(
      1,
      here,
      UP,
      wide,
      0.03,
      much * (this.share > 0.004 ? 1 : 0),
      Math.max(0.02, this.share),
      spin * 0.5,
    );
    air?.ring(2, here, UP, wide * 0.72, 0.012, much * 0.7, 0.6, -spin * 1.7);
    if (a > 0.5) {
      // Water goes up around her while she kicks.
      const k = (spin * 1.6) % 1;
      air?.ring(3, v2.copy(here).setY(here.y + 0.25 * k), UP, wide * (1 + 0.15 * k), 0.014, a * (1 - k));
      air?.ball(0, this.ray.from, 0.2 * ease(0.5, 1, a));
    } else if (w > 0.5) air?.ball(0, toe, 0.09, 0.8);
    const r = Math.random() * Math.PI * 2;
    if (Math.random() < 0.35)
      air?.sparks(v2.set(here.x + Math.cos(r) * wide, here.y, here.z + Math.sin(r) * wide), 1, {
        along: UP,
        cone: 0.5,
        speed: [0.6, 2.4],
        life: [0.2, 0.45],
        wide: 0.007,
        drag: 1,
        fall: 7,
      });
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
