import { CatmullRomCurve3, Vector3 } from "three";
import { type Bend, clamp, ease } from "../motion";
import { Board } from "./board";
import { type Act, Move, middleOf } from "./move";
import type { Answer, Going, Hands } from "./power";

/** When each part ends, in seconds: the stamp, the board is under her, up there, back again, and off the board. */
const [STAMP, UNDER, THERE, BACK, OFF] = [0.3, 0.52, 1.55, 2.95, 3.25];
const SKY = new Vector3(0, 1, 0);
/** How far up the board is before she rides. */
const FLOATS = 0.1;

/** A stamp of her metal leg, and a board of light opens under her. She rides up to the thing, touches it, and comes back. */
export class Surf extends Move {
  #way: CatmullRomCurve3 | null = null;
  /** How much of the way is the way there. */
  #half = 0.5;
  #off = new Vector3();
  #carve = 0;
  #board = new Board();
  #trails: [Vector3[], Vector3[]] = [[], []];

  constructor(hands: Hands) {
    super(hands, 6);
  }
  protected override began() {
    this.#way = null;
    this.#carve = 0;
    for (const t of this.#trails) t.length = 0;
  }
  #riding(t: number) {
    return this.hands.calm() ? 0 : ease(STAMP + 0.04, UNDER + 0.06, t) * (1 - ease(BACK, OFF, t));
  }

  protected override pose(bend: Bend, t: number) {
    const a = ease(0.02, STAMP - 0.08, t) * (1 - ease(STAMP - 0.08, STAMP, t));
    const k = this.#riding(t);
    const q = this.#carve;
    bend("RightUpLeg", -62 * a - 34 * k, 0, -13 * k);
    bend("RightLeg", 80 * a + 58 * k, 0, 0);
    bend("RightFoot", -20 * k, 0, 8 * k);
    bend("LeftUpLeg", -6 * a - 42 * k, 0, 15 * k);
    bend("LeftLeg", 14 * a + 64 * k, 0, 0);
    bend("LeftFoot", -6 * a - 24 * k, 0, -8 * k);
    bend("Spine", 5 * a + 14 * k, 0, 10 * q);
    bend("Spine1", 4 * k, 22 * k, 6 * q);
    bend("Spine2", 2 * k, 20 * k, 0);
    bend("Neck", -8 * k, 18 * k, -6 * q);
    bend("Head", -6 * k, 18 * k, -8 * q);
    bend("LeftArm", -12 * k, 0, 64 * k + 14 * q);
    bend("RightArm", 16 * k, 0, -58 * k + 14 * q);
    bend("LeftForeArm", -12 * k, 0, 0);
    bend("RightForeArm", -10 * k, 0, 0);
  }
  protected override lean(bend: Bend, t: number) {
    const k = ease(0.02, 0.12, t) * (1 - ease(0.12, 0.2, t));
    bend("RightUpLeg", -58 * k, 0, 0);
    bend("RightLeg", 76 * k, 0, 0);
  }

  protected send(a: Act, dt: number, go: Going): Answer | null {
    const { t } = a;
    const { motion, calm } = this.hands;
    const air = this.air;
    const from = a.from ?? go;
    const start = v1.set(from.x, from.y + FLOATS, from.z);
    const to = middleOf(a.target, v2);
    const ahead = Math.atan2(to.x - go.x, to.z - go.z);
    const k = this.#riding(t);
    motion.mood.smile = 0.5 + 0.5 * k;
    motion.mood.lift = calm() ? 0 : 0.35 * k;

    // The stamp: a ring of light runs out over the ground.
    if (t >= STAMP) {
      if (this.hear(a, "draw")) {
        v3.set(from.x, from.y + 0.06, from.z);
        air?.sparks(v3, 24, {
          along: v4.set(0, 0.35, 0),
          cone: 1,
          speed: [1, 7],
          life: [0.15, 0.45],
          wide: 0.01,
        });
      }
      const q = clamp((t - STAMP) / 0.6, 0, 1);
      if (q < 1)
        air?.ring(
          0,
          v3.set(from.x, from.y + 0.035, from.z),
          SKY,
          0.2 + 1.3 * (1 - (1 - q) ** 3),
          0.022,
          (1 - q) ** 1.3,
        );
    }
    if (calm()) {
      // Less motion: only the light goes there.
      const q = clamp((t - UNDER) / (THERE - UNDER), 0, 1);
      if (t < STAMP) return { facing: ahead, reach: 0 };
      if (q < 1) {
        if (q > 0) this.hear(a, "draw", "throw");
        air?.ball(0, this.lamp.lerpVectors(start, to, q), 0.35 + 0.3 * q);
        this.bright_ = 1;
      } else if (this.hear(a, "draw", "throw", "hit")) this.land(a);
      return t > THERE + 0.4 ? null : { facing: ahead, reach: 0 };
    }

    this.#way ??= this.#path(start, to);
    let u = 0;
    if (t > UNDER) {
      const there = clamp((t - UNDER) / (THERE - UNDER), 0, 1);
      const back = clamp((t - THERE) / (BACK - THERE), 0, 1);
      // Quick past the thing, and soft at both ends.
      u = this.#half * there * there * (1.6 - 0.6 * there) + (1 - this.#half) * (1 - (1 - back) ** 1.9);
    }
    const here = this.#way.getPointAt(clamp(u, 0, 1), v3);
    const way = this.#way.getTangentAt(clamp(u, 0.004, 0.996), v4);
    const next = this.#way.getTangentAt(clamp(u + 0.05, 0.004, 0.996), v5);
    const yaw = Math.atan2(way.x, way.z);
    const turn = Math.atan2(next.x, next.z) - yaw;
    const bend = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)) * 3, -1, 1);
    this.#carve += (bend * k - this.#carve) * Math.min(1, dt * 6);

    // She may have gone on meanwhile, so she comes back to where she stands now.
    const home = ease(THERE, BACK, t);
    here.x += (go.x - from.x) * home;
    here.z += (go.z - from.z) * home;
    const down = 1 - ease(BACK + 0.04, OFF - 0.06, t);
    this.#off.set(here.x - go.x, (here.y - go.y) * (t < UNDER ? ease(STAMP, UNDER, t) : down), here.z - go.z);
    if (t < UNDER) {
      this.#off.x = 0;
      this.#off.z = 0;
    }

    const open = ease(STAMP, UNDER, t) * (1 - ease(BACK + 0.05, OFF, t));
    if (open > 0.01) this.#ride(go, open, t < UNDER ? v4.set(Math.sin(yaw), 0, Math.cos(yaw)) : way, t);
    if (t > UNDER) this.hear(a, "draw", "throw");
    if (t >= THERE && this.hear(a, "draw", "throw", "hit")) this.land(a);
    if (t > OFF) return null;
    const facing = t < STAMP ? ahead + 1.2 : t < BACK ? yaw - 1.25 * k : 0;
    return { facing, reach: 0, off: this.#off };
  }

  /** Up past the thing in one bow, and down on the other side of it. */
  #path(start: Vector3, to: Vector3) {
    const side = start.x - to.x < -0.2 ? -1 : 1;
    const p = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const near = p(to.x, to.y - 0.75, to.z + 1.25);
    const mid = (k: number) => start.z + (near.z - start.z) * k;
    const out = [
      start.clone(),
      p(start.x + side * 1.0, start.y + 0.5, mid(0.3)),
      p(near.x + side * 1.3, near.y * 0.72 + 0.2, mid(0.8)),
      near,
    ];
    const back = [
      p(near.x - side * 1.7, near.y * 0.8, mid(0.74)),
      p(start.x - side * 1.2, start.y + 0.75, mid(0.24)),
      start.clone(),
    ];
    const curve = new CatmullRomCurve3([...out, ...back], false, "centripetal");
    const lengths = curve.getLengths(120);
    // Where on the whole way the thing is: the third of its six parts ends there.
    this.#half = (lengths[60] as number) / (lengths.at(-1) as number);
    return curve;
  }

  /** The board, and what it leaves behind in the air. */
  #ride(go: Going, open: number, way: Vector3, t: number) {
    const { air } = this;
    if (!air) return;
    const board = this.#board;
    board.middle.set(go.x, go.y, go.z).add(this.#off);
    board.middle.y -= 0.015;
    board.way.copy(way).normalize();
    board.lean = this.#carve;
    board.open = open;
    board.draw(air, 1);
    this.lamp.copy(board.middle).setY(board.middle.y + 0.3);
    this.bright_ = open * 0.9;
    const riding = t > UNDER && t < BACK;
    this.#trails.forEach((trail, i) => {
      if (riding) trail.push(board.at(new Vector3(), Math.PI + (i ? -0.7 : 0.7)));
      const keep = riding ? 34 : 0;
      while (trail.length > keep) trail.splice(0, keep ? 1 : 3);
      if (trail.length > 3) air.line(4 + i, trail, 0.03, 0.95, (x) => x * x);
    });
    if (riding && Math.random() < 0.7)
      air.sparks(board.at(v5, Math.PI), 1, {
        along: v6.copy(board.way).negate(),
        cone: 0.35,
        speed: [0.6, 4.6],
        life: [0.15, 0.45],
        wide: 0.01,
      });
  }
}
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const [v5, v6] = [new Vector3(), new Vector3()];
