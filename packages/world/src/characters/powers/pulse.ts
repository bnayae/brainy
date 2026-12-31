import { Vector3 } from "three";
import { type Bend, ease } from "../motion";
import { type Act, Move, middleOf } from "./move";
import type { Answer, Going, Hands } from "./power";

/** When each part ends, in seconds: the hand goes up, light gathers in it, and the first beat gets there. */
const [UP, FULL, THERE] = [0.22, 0.95, 1.5];
/** Seconds between one beat and the next. */
const BEAT = 0.12;

/** Light runs down his cracks into the open palm, and leaves it in three beats, ring after ring. */
export class Pulse extends Move {
  protected override palm = 1;
  #from = new Vector3();

  constructor(hands: Hands) {
    super(hands, 5);
  }

  protected override pose(bend: Bend, t: number) {
    const load = ease(0.05, FULL - 0.15, t) * (1 - ease(FULL - 0.1, FULL, t));
    const push = ease(FULL - 0.08, FULL, t) * (1 - ease(THERE, THERE + 0.35, t));
    bend("Spine", -4 * load + 8 * push, 10 * load - 14 * push, 0);
    bend("Spine2", -3 * load + 4 * push, 8 * load - 10 * push, 0);
    bend("LeftUpLeg", -16 * push, 4 * push, 3 * push);
    bend("LeftLeg", 20 * push, 0, 0);
    bend("RightUpLeg", 14 * push, 0, -4 * push);
    bend("RightFoot", -10 * push, 0, 0);
    bend("LeftArm", 24 * push, 0, 10 * push);
    bend("LeftForeArm", -40 * push, 0, 0);
  }

  protected send(a: Act, _dt: number, go: Going): Answer | null {
    const { t } = a;
    const { motion, calm, tall } = this.hands;
    const air = this.air;
    const { at } = a.target;
    // To us while it gathers, so one sees his face in the light, and then to the thing.
    const facing = t < FULL - 0.3 ? -0.42 : Math.atan2(at.x - go.x, at.z - go.z);
    const mood = motion.mood;
    mood.focus = 0.6 * ease(0.2, 0.7, t) * (1 - ease(FULL, FULL + 0.2, t));
    mood.smile = ease(FULL, FULL + 0.4, t);
    mood.lift = calm() ? 0 : 0.7 * ease(0.3, FULL, t) * (1 - ease(THERE, THERE + 0.3, t));
    const f = go.facing;
    const ahead = v1.set(Math.sin(f), 0, Math.cos(f));
    const right = v2.set(-Math.cos(f), 0, Math.sin(f));
    const push = ease(FULL - 0.08, FULL, t);
    const pull = ease(FULL - 0.32, FULL - 0.12, t) * (1 - push);
    motion.reach.open = 1;
    motion.reach.to
      .set(go.x, go.y + 1.22 * tall, go.z)
      .addScaledVector(ahead, (0.36 - 0.14 * pull + 0.22 * push) * tall)
      .addScaledVector(right, 0.16 * tall);
    const palm = motion.at("RightHandMiddle1", v3).addScaledVector(ahead, 0.13);
    const reach = ease(0.02, UP, t) * (1 - ease(THERE, THERE + 0.35, t));

    if (t < FULL) {
      const k = ease(0.15, FULL - 0.1, t);
      this.lamp.copy(palm);
      this.bright_ = k;
      if (t < UP) return { facing, reach };
      this.hear(a, "draw");
      const beat = calm() ? 0 : 0.03 * Math.sin(t * 24);
      air?.ball(0, palm, 0.16 + 0.3 * k + beat, 0.4 + 0.6 * k);
      // Three rings that turn around the ball, each at its own slant.
      for (let i = 0; i < 3; i++) {
        const on = ease(UP + i * 0.14, UP + 0.25 + i * 0.14, t);
        const spin = calm() ? i : t * 3 + i * 2.1;
        v4.set(Math.sin(spin) * 0.8, Math.cos(spin * 0.8 + i), 0.7).normalize();
        air?.ring(i, palm, v4, (0.13 + 0.055 * i) * (1.3 - 0.3 * on), 0.009, on * 0.9);
      }
      if (Math.random() < 0.45) {
        // Light that is pulled in from around him.
        v4.randomDirection().multiplyScalar(0.5).add(palm);
        air?.sparks(v4, 1, {
          along: v5.copy(palm).sub(v4).normalize(),
          cone: 0.1,
          speed: [2, 3.2],
          life: [0.16, 0.24],
          wide: 0.007,
          drag: 0.5,
          fall: 0,
        });
      }
      this.#from.copy(palm);
      return { facing, reach };
    }

    if (this.hear(a, "draw", "throw"))
      air?.sparks(this.#from, 14, { along: ahead, cone: 0.5, speed: [2, 9], life: [0.15, 0.4], wide: 0.01 });
    const to = middleOf(a.target, v4);
    const way = v5.copy(to).sub(this.#from).normalize();
    for (let i = 0; i < 3; i++) {
      const k = (t - FULL - i * BEAT) / (THERE - FULL);
      if (k <= 0 || k >= 1) continue;
      const e = k * k * 0.35 + k * 0.65;
      const here = v6.copy(this.#from).lerp(to, e);
      here.y += calm() ? 0 : Math.sin(e * Math.PI) * 0.5;
      air?.ring(i, here, way, 0.13 + e * (0.62 + 0.18 * i), 0.018 + 0.034 * e, 1 - 0.2 * i);
      if (i) continue;
      air?.ball(0, here, 0.34 + 0.6 * e);
      this.lamp.copy(here);
      this.bright_ = 1;
      air?.sparks(here, 1, {
        along: v3.copy(way).negate(),
        cone: 0.5,
        speed: [0.6, 5],
        life: [0.15, 0.4],
        wide: 0.01,
      });
    }
    // Each beat that comes after the first makes the shape ring once more.
    if (t >= THERE && this.hear(a, "draw", "throw", "hit")) this.land(a);
    return t > THERE + 2 * BEAT + 0.3 ? null : { facing, reach };
  }
}
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const [v4, v5, v6] = [new Vector3(), new Vector3(), new Vector3()];
