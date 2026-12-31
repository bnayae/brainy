import { Vector3 } from "three";
import { type Bend, ease } from "../motion";
import { type Act, Move, middleOf } from "./move";
import type { Answer, Going, Hands } from "./power";

/** When each part ends, in seconds: bending down, spinning, kicking, flying. */
const [BENT, SPUN, KICKED, THERE] = [0.24, 0.84, 0.98, 1.52];
const UP = new Vector3(0, 1, 0);

/**
 * One spin on the wet street: the shoe draws a ring of light around her in the water, and the ring flies off the end of
 * the kick, winding around itself.
 */
export class Kick extends Move {
  #off = new Vector3();
  /** Where the shoe has been. */
  #trail: Vector3[] = [];

  constructor(hands: Hands) {
    super(hands, 6);
  }
  protected override began() {
    this.#trail.length = 0;
  }

  protected override pose(bend: Bend, t: number) {
    const calm = this.hands.calm();
    const w = ease(0, BENT, t) * (1 - ease(BENT, BENT + 0.1, t));
    const s = calm ? 0 : ease(BENT - 0.05, BENT + 0.15, t) * (1 - ease(SPUN, KICKED, t));
    const k = ease(SPUN - 0.02, KICKED, t) * (1 - ease(KICKED + 0.2, KICKED + 0.6, t));
    // Round the whole way on her left foot, faster and faster.
    if (!calm) bend("Hips", 0, 360 * ease(BENT, SPUN + 0.05, t), 0);
    bend("RightUpLeg", 25 * w - 28 * s - 88 * k, 0, -46 * s);
    bend("RightLeg", 45 * w + 8 * s, 0, 0);
    bend("RightFoot", 18 * Math.max(s, k), 0, 0);
    bend("LeftUpLeg", -14 * w - 10 * s, 0, 2 * s);
    bend("LeftLeg", 30 * w + 22 * s + 6 * k, 0, 0);
    bend("LeftFoot", -15 * w - 12 * s, 0, 0);
    bend("LeftArm", -10 * k, 0, 62 * s + 48 * k);
    bend("RightArm", 10 * w + 20 * k, 0, -62 * s - 52 * k);
    bend("Spine", 8 * w + 4 * s - 10 * k, -14 * w, 10 * s);
    bend("Spine2", 6 * w - 6 * k, -12 * w, 6 * s);
    bend("Head", -6 * w, 0, -10 * s);
  }
  /** Next to it, a short tap with the toe. */
  protected override lean(bend: Bend, t: number) {
    const k = ease(0.05, 0.2, t) * (1 - ease(0.3, 0.6, t));
    bend("RightUpLeg", -48 * k, 0, 0);
    bend("RightLeg", 30 * k, 0, 0);
    bend("Spine", -6 * k, 0, 0);
  }

  protected send(a: Act, _dt: number, go: Going): Answer | null {
    const { t } = a;
    const { motion, calm } = this.hands;
    const air = this.air;
    const facing = Math.atan2(a.target.at.x - go.x, a.target.at.z - go.z);
    const mood = motion.mood;
    mood.smile = 1;
    mood.lift = calm() ? 0 : 0.5 * ease(BENT, SPUN, t) * (1 - ease(KICKED, THERE, t));
    const shoe = motion.at("RightToeBase", v1);
    const ground = v2.set(go.x, go.y + 0.035, go.z);
    // The ring that the shoe leaves in the water.
    const drawn = ease(BENT, SPUN, t);
    const left = drawn * (1 - ease(KICKED, KICKED + 0.3, t));
    if (left > 0.01) {
      this.hear(a, "draw");
      const from = -go.facing + Math.PI / 2;
      air?.ring(0, ground, UP, 0.42 + 0.4 * drawn, 0.02, left, Math.max(0.05, drawn), from);
      air?.ring(1, ground, UP, 0.3 + 0.28 * drawn, 0.01, left * 0.6);
      this.lamp.copy(ground).setY(go.y + 0.3);
      this.bright_ = left * 0.8;
      if (Math.random() < 0.7) {
        const r = Math.random() * Math.PI * 2;
        v3.set(Math.cos(r), 0, Math.sin(r));
        air?.sparks(v4.copy(ground).addScaledVector(v3, 0.5 + 0.35 * drawn), 2, {
          along: v3.setY(1.2).normalize(),
          cone: 0.35,
          speed: [0.8, 3.6],
          life: [0.2, 0.5],
          wide: 0.007,
          drag: 1,
          fall: 8,
        });
      }
    }
    if (t > BENT && t < KICKED && !calm()) this.#trail.push(shoe.clone());
    else this.#trail.splice(0, 3);
    if (this.#trail.length > 34) this.#trail.shift();
    if (this.#trail.length > 3) air?.line(2, this.#trail, 0.026, 1, (x) => x);

    if (t < KICKED) return { facing, reach: 0 };
    if (this.hear(a, "draw", "throw")) {
      this.#off.copy(shoe);
      air?.sparks(shoe, 20, {
        along: v3.set(0, 1.2, -1).normalize(),
        cone: 0.6,
        speed: [1.5, 7],
        life: [0.2, 0.6],
        wide: 0.01,
      });
    }
    if (t < THERE) {
      const k = (t - KICKED) / (THERE - KICKED);
      const e = k * k * 0.3 + k * 0.7;
      const to = middleOf(a.target, v4);
      const high = calm() ? 0 : 0.75;
      const path = (x: number, out: Vector3) => {
        out.copy(this.#off).lerp(to, x);
        out.y += Math.sin(x * Math.PI) * high;
        return out;
      };
      const way = v2.copy(to).sub(this.#off).normalize();
      const side = v3.crossVectors(way, UP).normalize();
      const over = v5.crossVectors(side, way);
      const wide = 0.024 + 0.03 * e;
      for (const [i, turn] of [0, Math.PI, -1].entries()) {
        const n = 30;
        const points = wound.slice(0, n);
        points.forEach((p, j) => {
          const x = Math.max(0, e - (n - 1 - j) * 0.013);
          const r = turn < 0 ? 0 : 0.08 + 0.42 * x;
          path(x, p)
            .addScaledVector(side, Math.cos(x * 17 + turn) * r)
            .addScaledVector(over, Math.sin(x * 17 + turn) * r);
        });
        air?.line(3 + i, points, turn < 0 ? wide * 1.3 : wide, 1, (x) => x * x);
      }
      path(e, this.lamp);
      air?.ball(0, this.lamp, 0.3 + 0.45 * e);
      this.bright_ = 1;
      air?.sparks(this.lamp, 1, {
        along: way.negate(),
        cone: 0.5,
        speed: [0.6, 5],
        life: [0.15, 0.4],
        wide: 0.01,
      });
      return { facing, reach: 0 };
    }
    if (this.hear(a, "draw", "throw", "hit")) this.land(a);
    return t > THERE + 0.35 ? null : { facing, reach: 0 };
  }
}
const [v1, v2, v3, v4, v5] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const wound = Array.from({ length: 30 }, () => new Vector3());
