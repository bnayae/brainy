import { Vector3 } from "three";
import type { Body } from "../body";
import { Charge, type ChargeOptions } from "../charge";
import { FINGERS, Hands, newHold } from "../hands";
import { type Bend, Motion } from "../motion";

const UP = new Vector3(0, 1, 0);
/** How high the robot is, and where it stands from him as we see them, whichever way he was turned. In metres. */
const TOP = 1.62;
const BESIDE = new Vector3(0.97, 0, 0.35);

/** The builder: his robot stands beside him and fills up with light as far as the amount, and then pours it from its hands. */
export class RobotCharge extends Charge {
  #hands: Hands;
  #hold = newHold();
  #bot: Body;
  #moves: Motion;
  /** How much of the robot is there. */
  #built = 0;
  #aims = 0;
  #where = new Vector3();
  #turned = 0;

  constructor(o: ChargeOptions) {
    super(o, 5);
    if (!o.helper) throw new Error("There is no robot");
    this.#bot = o.helper;
    this.#hands = new Hands(o.body, o.tall);
    this.#moves = new Motion(this.#bot, o.tall);
    this.#moves.over = {
      pose: (bend) => {
        const a = this.#aims;
        bend("LeftArm", -72, 0, -10, a);
        bend("RightArm", -72, 0, 10, a);
        bend("LeftForeArm", 4, 0, 0, a);
        bend("RightForeArm", 4, 0, 0, a);
        bend("Spine", 6, 0, 0, a);
        bend("LeftUpLeg", -22, 0, 4, a);
        bend("LeftLeg", 26, 0, 0, a);
        bend("RightUpLeg", 10, 0, -4, a);
        bend("RightFoot", -10, 0, 0, a);
      },
      hold: () => {},
    };
  }
  protected setting(bend: Bend, w: number) {
    bend("Spine", 4, 10, 0, w);
    bend("Neck", 4, 14, 0, w);
    bend("Head", 6, 18, 0, w);
  }
  protected pouring(bend: Bend, a: number) {
    bend("LeftUpLeg", -16, 0, 4, a);
    bend("LeftLeg", 20, 0, 0, a);
    bend("RightUpLeg", 8, 0, -4, a);
    bend("RightFoot", -8, 0, 0, a);
  }
  protected override get ready() {
    return this.#built > 0.95;
  }
  protected place(w: number, a: number, dt: number) {
    const { body, tall, calm, motion } = this.o;
    const much = Math.max(w, a);
    const { group } = this.#bot;
    const stands = v1.copy(body.group.position).add(BESIDE);
    if (!group.visible) {
      this.#where.copy(stands);
      this.#turned = 0.1;
    }
    this.dial.at.copy(this.#where).setY(this.#where.y + TOP * 0.6);
    // It is made of light when it is asked for, and is light again afterwards.
    const to = much > 0.05 ? 1 : 0;
    this.#built += Math.sign(to - this.#built) * Math.min(Math.abs(to - this.#built), dt / (to ? 0.45 : 0.3));
    group.visible = this.#built > 0;
    if (!group.visible) return;
    this.#aims = a;
    const at = this.#where;
    const want = a > 0.1 ? Math.atan2(this.aim.x - at.x, this.aim.z - at.z) : 0.1;
    this.#turned +=
      Math.atan2(Math.sin(want - this.#turned), Math.cos(want - this.#turned)) * (1 - Math.exp(-dt * 12));
    group.position.copy(at);
    group.rotation.y = this.#turned;
    group.updateMatrixWorld(true);
    this.#moves.update(dt, 0, 0);
    this.#bot.cut(this.#built < 1 ? at.y + TOP * this.#built : 99);

    // His metal hand: open over it while it fills, and pointing the way while it pours.
    const h = this.#hold;
    h.from = [0, 0, 0];
    this.way(0.9, -0.7, -0.2, h.elbow);
    if (a > w) {
      this.out(0.2, 1.12, 0.46, h.at);
      this.way(0.1, 0, 1, h.along);
      this.way(0.3, -1, 0, h.palm);
    } else {
      this.out(0.38, 1.0 + 0.14 * this.share, 0.3, h.at);
      this.way(0.8, 0.3, 0.45, h.along);
      this.way(0.1, -1, 0.1, h.palm);
    }
    this.#hands.hold("Left", h, much);
    for (const [i, f] of FINGERS.entries())
      this.#hands.bend("Left", f, a > w && i ? [62, 70, 40] : [4, 8, 6], much, [8, 2, -5, -12][i]);

    const { strokes: air } = this;
    if (!air) return;
    const spin = calm() ? 0 : this.time;
    // The light in the robot: rings up to the height of the amount, and a brighter one on top.
    const full = at.y + 0.06 + (TOP - 0.1) * this.share;
    const level = v2.copy(at).setY(this.#built < 1 ? at.y + TOP * this.#built : full);
    air.ring(0, level, UP, 0.4, 0.026, this.#built);
    air.ring(1, v3.copy(at).setY(at.y + 0.04), UP, 0.52, 0.012, this.#built * 0.8, 0.75, spin * 2);
    if (this.share > 0.02) {
      const k = calm() ? 0.5 : (spin * 0.8) % 1;
      air.ring(
        2,
        v3.setY(at.y + 0.06 + (full - at.y - 0.06) * k),
        UP,
        0.38,
        0.012,
        this.#built * Math.sin(k * Math.PI),
      );
    }
    if (w > a) {
      const hand = motion.at("LeftHandMiddle1", v3);
      thread.forEach((p, j) => {
        const x = j / (thread.length - 1);
        p.copy(hand).lerp(level, x);
        p.y += Math.sin(x * Math.PI) * 0.1 + (calm() ? 0 : 0.012 * Math.sin(x * 21 + spin * 37));
      });
      air.line(3, thread, 0.012, w);
    }
    // Between both of its hands.
    const [l, r] = [this.#moves.at("LeftHandMiddle1", v4), this.#moves.at("RightHandMiddle1", v5)];
    this.ray.from
      .copy(l)
      .add(r)
      .multiplyScalar(0.5)
      .addScaledVector(v3.copy(this.aim).sub(this.ray.from).normalize(), 0.08 * tall);
    if (a > 0.5) air.ball(0, this.ray.from, 0.24, a);
    body.group.updateMatrixWorld(true);
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const [v4, v5] = [new Vector3(), new Vector3()];
const thread = Array.from({ length: 16 }, () => new Vector3());
