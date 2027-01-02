import { type Bone, Euler, Quaternion, Vector3 } from "three";
import type { Moves } from "../moves";
import { LIMBS } from "../moves/climb";
import { LANDS, ROLLS, RUNS } from "../moves/leap";
import type { Body } from "./body";
import { Hands, newHold, type Side } from "./hands";
import { type Acro, ease } from "./motion";

/** Joint by joint, in degrees around x, y and z, as in motion.ts. What is left out is as in `REST`. */
type Pose = Readonly<Record<string, readonly [x: number, y: number, z: number]>>;

const REST: Pose = {
  Hips: [0, 0, 0],
  Spine: [0, 0, 0],
  Spine1: [0, 0, 0],
  Spine2: [0, 0, 0],
  Neck: [0, 0, 0],
  Head: [0, 0, 0],
  LeftShoulder: [0, 0, 0],
  RightShoulder: [0, 0, 0],
  LeftArm: [0, 0, 0],
  RightArm: [0, 0, 0],
  LeftForeArm: [0, 0, 0],
  RightForeArm: [0, 0, 0],
  LeftHand: [0, 0, 0],
  RightHand: [0, 0, 0],
  LeftUpLeg: [0, 0, 0],
  RightUpLeg: [0, 0, 0],
  LeftLeg: [6, 0, 0],
  RightLeg: [6, 0, 0],
  LeftFoot: [0, 0, 0],
  RightFoot: [0, 0, 0],
  LeftToeBase: [0, 0, 0],
  RightToeBase: [0, 0, 0],
};
const JOINTS = Object.keys(REST);

// ---- At a run: one leg leads, and the other one pushes off and trails. Here the left one leads.
const PUSHES: Pose = {
  Hips: [9, -6, 0],
  Spine: [-3, 5, 0],
  Spine1: [-4, 6, 0],
  Spine2: [-5, 7, 0],
  Neck: [-2, -6, 0],
  Head: [-4, -6, 0],
  LeftArm: [44, 0, 20],
  LeftForeArm: [-34, 0, 0],
  RightArm: [-112, 0, -12],
  RightForeArm: [-30, 0, 0],
  LeftUpLeg: [-86, 0, 2],
  LeftLeg: [92, 0, 0],
  LeftFoot: [4, 0, 0],
  RightUpLeg: [20, 0, -3],
  RightLeg: [8, 0, 0],
  RightFoot: [46, 0, 0],
  RightToeBase: [-10, 0, 0],
};
const FLIES: Pose = {
  Hips: [12, -4, 0],
  Spine: [2, 4, 0],
  Spine1: [1, 5, 0],
  Spine2: [-3, 6, 0],
  Neck: [-6, -5, 0],
  Head: [-6, -5, 0],
  LeftShoulder: [0, 0, 8],
  RightShoulder: [0, 0, -8],
  LeftArm: [22, 0, 62],
  LeftForeArm: [-22, 0, 0],
  RightArm: [-46, 0, -54],
  RightForeArm: [-26, 0, 0],
  LeftUpLeg: [-76, 0, 4],
  LeftLeg: [62, 0, 0],
  LeftFoot: [10, 0, 0],
  RightUpLeg: [34, 0, -5],
  RightLeg: [66, 0, 0],
  RightFoot: [34, 0, 0],
};
const COMES: Pose = {
  Hips: [6, 0, 0],
  Spine: [3, 2, 0],
  Spine1: [3, 2, 0],
  Spine2: [1, 2, 0],
  Neck: [4, -2, 0],
  Head: [6, -2, 0],
  LeftShoulder: [0, 0, 6],
  RightShoulder: [0, 0, -6],
  LeftArm: [-6, 0, 50],
  LeftForeArm: [-20, 0, 0],
  RightArm: [-4, 0, -54],
  RightForeArm: [-20, 0, 0],
  LeftUpLeg: [-42, 0, 2],
  LeftLeg: [12, 0, 0],
  LeftFoot: [2, 0, 0],
  RightUpLeg: [-4, 0, -3],
  RightLeg: [62, 0, 0],
  RightFoot: [20, 0, 0],
};
// ---- From standing: straight up, both legs together.
const SPRINGS: Pose = {
  Hips: [0, 0, 0],
  Spine: [-5, 0, 0],
  Spine1: [-6, 0, 0],
  Spine2: [-7, 0, 0],
  Neck: [-6, 0, 0],
  Head: [-10, 0, 0],
  LeftShoulder: [0, 0, 14],
  RightShoulder: [0, 0, -14],
  LeftArm: [-152, 0, 14],
  RightArm: [-152, 0, -14],
  LeftForeArm: [12, 0, 0],
  RightForeArm: [12, 0, 0],
  LeftUpLeg: [6, 0, 2],
  RightUpLeg: [2, 0, -2],
  LeftLeg: [6, 0, 0],
  RightLeg: [10, 0, 0],
  LeftFoot: [50, 0, 0],
  RightFoot: [46, 0, 0],
};
const HANGS: Pose = {
  Hips: [6, 0, 0],
  Spine: [2, 0, 0],
  Spine1: [1, 0, 0],
  Neck: [2, 0, 0],
  Head: [2, 0, 0],
  LeftShoulder: [0, 0, 8],
  RightShoulder: [0, 0, -8],
  LeftArm: [-44, 0, 58],
  RightArm: [-44, 0, -58],
  LeftForeArm: [-14, 0, 0],
  RightForeArm: [-14, 0, 0],
  LeftUpLeg: [-52, 0, 6],
  RightUpLeg: [-30, 0, -6],
  LeftLeg: [82, 0, 0],
  RightLeg: [64, 0, 0],
  LeftFoot: [26, 0, 0],
  RightFoot: [30, 0, 0],
};
const DROPS: Pose = {
  Hips: [6, 0, 0],
  Spine: [4, 0, 0],
  Spine1: [3, 0, 0],
  Neck: [5, 0, 0],
  Head: [8, 0, 0],
  LeftShoulder: [0, 0, 5],
  RightShoulder: [0, 0, -5],
  LeftArm: [-24, 0, 48],
  RightArm: [-24, 0, -48],
  LeftForeArm: [-16, 0, 0],
  RightForeArm: [-16, 0, 0],
  LeftUpLeg: [-24, 0, 5],
  RightUpLeg: [-20, 0, -5],
  LeftLeg: [28, 0, 0],
  RightLeg: [26, 0, 0],
  LeftFoot: [12, 0, 0],
  RightFoot: [12, 0, 0],
};
// ---- Up high where hardly anything pulls: one drifts, with the arms out and the legs loose.
const DRIFTS: Pose = {
  Hips: [4, 0, 0],
  Spine: [-3, 0, 0],
  Spine1: [-4, 0, 0],
  Spine2: [-4, 0, 0],
  Neck: [-4, 0, 0],
  Head: [-6, 0, 0],
  LeftShoulder: [0, 0, 12],
  RightShoulder: [0, 0, -12],
  LeftArm: [-112, 0, 46],
  RightArm: [-118, 0, -42],
  LeftForeArm: [-20, 0, 0],
  RightForeArm: [-14, 0, 0],
  LeftUpLeg: [-34, 0, 7],
  RightUpLeg: [-6, 0, -6],
  LeftLeg: [52, 0, 0],
  RightLeg: [30, 0, 0],
  LeftFoot: [34, 0, 0],
  RightFoot: [40, 0, 0],
};
// ---- A somersault and a roll: small and round, the chin on the chest and the hands on the shins.
const TUCKS: Pose = {
  Hips: [0, 0, 0],
  Spine: [20, 0, 0],
  Spine1: [22, 0, 0],
  Spine2: [20, 0, 0],
  Neck: [22, 0, 0],
  Head: [20, 0, 0],
  LeftArm: [-52, 0, 8],
  RightArm: [-52, 0, -8],
  LeftForeArm: [-26, 0, 0],
  RightForeArm: [-26, 0, 0],
  LeftUpLeg: [-116, 0, 7],
  RightUpLeg: [-112, 0, -7],
  LeftLeg: [126, 0, 0],
  RightLeg: [122, 0, 0],
  LeftFoot: [22, 0, 0],
  RightFoot: [22, 0, 0],
};
const ROUND: Pose = {
  ...TUCKS,
  Spine: [24, 0, 0],
  Spine1: [25, 0, 0],
  Spine2: [22, 0, 0],
  Neck: [30, 0, 0],
  Head: [24, 0, 0],
  LeftArm: [-84, 0, 10],
  RightArm: [-70, 0, -14],
  LeftForeArm: [-34, 0, 0],
  RightForeArm: [-46, 0, 0],
  LeftUpLeg: [-108, 0, 8],
  RightUpLeg: [-92, 0, -6],
  LeftLeg: [122, 0, 0],
  RightLeg: [102, 0, 0],
};
// ---- Down on the ground: the knees take it, and the arms come forward.
const SINKS: Pose = {
  Hips: [26, 0, 0],
  Spine: [10, 0, 0],
  Spine1: [9, 0, 0],
  Spine2: [4, 0, 0],
  Neck: [-16, 0, 0],
  Head: [-20, 0, 0],
  LeftArm: [-10, 0, 34],
  RightArm: [-10, 0, -34],
  LeftForeArm: [-12, 0, 0],
  RightForeArm: [-12, 0, 0],
  LeftUpLeg: [-92, 7, 6],
  RightUpLeg: [-84, -7, -6],
  LeftLeg: [94, 0, 0],
  RightLeg: [88, 0, 0],
  LeftFoot: [-28, 0, 0],
  RightFoot: [-30, 0, 0],
};
// ---- On a wall, before hands and feet are put where they hold.
const CLINGS: Pose = {
  Hips: [6, 0, 0],
  Spine: [-3, 0, 0],
  Spine1: [-3, 0, 0],
  Spine2: [-2, 0, 0],
  Neck: [-8, 0, 0],
  Head: [-12, 0, 0],
  LeftShoulder: [0, 0, 10],
  RightShoulder: [0, 0, -10],
  LeftArm: [-140, 0, 20],
  RightArm: [-140, 0, -20],
  LeftUpLeg: [-70, 30, 20],
  RightUpLeg: [-70, -30, -20],
  LeftLeg: [70, 0, 0],
  RightLeg: [70, 0, 0],
};

/** How much a joint swings while one drifts, forwards and to the side, and when. */
const DRIFTING: readonly (readonly [joint: string, x: number, z: number, at: number])[] = [
  ["LeftArm", 12, 9, 0],
  ["RightArm", 11, 8, 1.7],
  ["LeftForeArm", 9, 0, 0.9],
  ["RightForeArm", 9, 0, 2.5],
  ["LeftUpLeg", 10, 2, 2.1],
  ["RightUpLeg", 12, 2, 5.0],
  ["LeftLeg", 13, 0, 2.9],
  ["RightLeg", 13, 0, 5.9],
  ["Spine1", 3, 3, 0.4],
  ["Hips", 3, 2, 1.2],
  ["Head", 4, 2, 2.2],
];

const other = (joint: string) =>
  joint.startsWith("Left")
    ? joint.replace("Left", "Right")
    : joint.startsWith("Right")
      ? joint.replace("Right", "Left")
      : joint;
/** The same with the other leg in front. */
const mirrored = (p: Pose): Pose =>
  Object.fromEntries(Object.entries(p).map(([j, [x, y, z]]) => [other(j), [x, -y, -z]]));
const other_ = new Map<Pose, Pose>([PUSHES, FLIES, COMES, ROUND].map((p) => [p, mirrored(p)]));

/** What could touch the ground: a joint, a point from there in metres of the resting body, and how thick it is there. */
const TOUCHES: readonly (readonly [string, readonly [number, number, number], number])[] = [
  ["Head", [0, 0.1, 0], 0.13],
  ["Neck", [0, 0, -0.02], 0.07],
  ["Spine2", [0, 0.1, -0.02], 0.09],
  ["Spine1", [0, 0, -0.02], 0.1],
  ["Hips", [0, 0, -0.03], 0.1],
  ["LeftLeg", [0, 0, 0], 0.055],
  ["RightLeg", [0, 0, 0], 0.055],
  ["LeftForeArm", [0, 0, 0], 0.04],
  ["RightForeArm", [0, 0, 0], 0.04],
  ["LeftHand", [0, 0, 0], 0.03],
  ["RightHand", [0, 0, 0], 0.03],
  ["LeftFoot", [0, -0.1, -0.05], 0],
  ["RightFoot", [0, -0.1, -0.05], 0],
  ["LeftToeBase", [0, -0.015, 0.08], 0],
  ["RightToeBase", [0, -0.015, 0.08], 0],
];
/** The middle of a body that is small and round, from its hips. It turns around that. */
const MIDDLE = new Vector3(0, 0.13, 0.1);
/** What the place says about the body now. */
export interface Acting {
  moves: Moves;
  /** How fast one goes over the ground. */
  speed: number;
}

/**
 * How a jump, a somersault, a roll and a climb look. The numbers come from moves/, and every joint goes softly from one
 * pose to the next, so that nothing jumps but the character.
 */
export class Acrobat implements Acro {
  now: Acting | null = null;
  readonly #body: Body;
  readonly #tall: number;
  readonly #hands: Hands;
  readonly #counted: { in(p: Vector3): Vector3; side(): number };
  readonly #pose = new Map<string, Quaternion>();
  readonly #goal = new Map<string, Quaternion>();
  readonly #hold = { Left: newHold(), Right: newHold() };
  readonly #touches: [Bone, Vector3, number][];
  readonly #high: number;
  /** How much of the body it has, from 0 to 1. */
  #much = 0;
  #free = 0;
  #turn = 0;
  #aside = 0;
  /** How much the hands and the feet are on the wall. */
  #grip = 0;

  constructor(body: Body, tall: number, counted: { in(p: Vector3): Vector3; side(): number }) {
    this.#body = body;
    this.#tall = tall;
    this.#counted = counted;
    this.#hands = new Hands(body, tall);
    this.#high = body.at("Hips").y;
    this.#touches = TOUCHES.map(([j, at, r]) => [body.joint(j), new Vector3(...at), r]);
    for (const j of JOINTS) {
      this.#pose.set(j, new Quaternion());
      this.#goal.set(j, new Quaternion());
    }
  }
  get aloft() {
    const { now } = this;
    if (!now) return false;
    const { climb, leap } = now.moves;
    return !!climb || leap.phase === "air" || leap.phase === "rolls";
  }
  /** Nothing of it is left to see. */
  get over() {
    return !this.now?.moves.busy && this.#much < 0.01;
  }

  // ---- which pose
  #clear = true;
  #set(pose: Pose, much = 1) {
    if (much <= 0) return;
    for (const j of JOINTS) {
      const [x, y, z] = pose[j] ?? (REST[j] as readonly [number, number, number]);
      q.setFromEuler(e.set(x * DEG, y * DEG, z * DEG, "YXZ"));
      const goal = this.#goal.get(j) as Quaternion;
      if (this.#clear) goal.copy(q);
      else goal.slerp(q, much);
    }
    this.#clear = false;
  }
  #side(pose: Pose) {
    return (this.now?.moves.leap.count ?? 0) % 2 ? pose : (other_.get(pose) as Pose);
  }

  pose(dt: number) {
    const { now } = this;
    if (!now) return;
    const { leap, climb } = now.moves;
    const phase = climb ? "climb" : leap.phase;
    this.#clear = true;
    let much = 1;
    let quick = 16;
    let free = 0;
    this.#turn = 0;
    this.#aside = 0;
    if (climb) {
      this.#set(CLINGS);
      const { du, dv } = climb;
      const head = this.#goal.get("Head") as Quaternion;
      head.multiply(q.setFromEuler(e.set(-dv * 9 * DEG, -du * 22 * DEG, 0, "YXZ")));
      // The side of the higher hand goes up, and the hips come out from under the other one.
      const { LeftHand: l, RightHand: r } = climb.limbs;
      const up = Math.max(-0.5, Math.min(0.5, l.v - r.v));
      for (const [j, k] of [
        ["Hips", -9],
        ["Spine1", 20],
        ["Spine2", 20],
        ["Head", -18],
      ] as const)
        (this.#goal.get(j) as Quaternion).multiply(
          q.setFromEuler(e.set(0, -up * k * 0.9 * DEG, up * k * DEG, "YXZ")),
        );
      quick = 14;
      free = 1;
    } else if (phase === "air") {
      const k = leap.way;
      if (leap.carried !== null) {
        this.#set(SPRINGS);
        // Whoever is up there for long has time to let go, and swings a little.
        const long = ease(0.8, 2.4, leap.t / Math.max(0.05, k));
        this.#set(k < 0.5 || long > 0.5 ? DRIFTS : HANGS, ease(0.16, 0.44, k) * (0.35 + 0.65 * long));
        for (const [j, x, z, at] of DRIFTING)
          (this.#goal.get(j) as Quaternion).multiply(
            q.setFromEuler(e.set(x * DEG * long * Math.sin(leap.t * 1.9 + at), 0, z * DEG * long * Math.sin(leap.t * 1.3 + at), "YXZ")), // biome-ignore format: in a line
          );
        this.#set(DROPS, ease(0.66, 0.95, k));
        quick = 9 + 9 * (1 - long);
      } else if (leap.ran) {
        this.#set(this.#side(PUSHES));
        this.#set(this.#side(FLIES), ease(0.06, 0.42, k));
        this.#set(this.#side(COMES), ease(0.46, 0.84, k));
      } else {
        this.#set(SPRINGS);
        this.#set(HANGS, ease(0.14, 0.48, k));
        this.#set(DROPS, ease(0.62, 0.94, k));
      }
      free = ease(0, 0.07, leap.t);
      const { flip } = leap;
      if (flip) {
        const p = flip.t / flip.long;
        const round = ease(0, 0.16, p) * (1 - ease(0.76, 1, p));
        this.#set(TUCKS, round);
        // It is quickest while the body is small, as it really is.
        const a = p - (0.5 * Math.sin(2 * Math.PI * p)) / (2 * Math.PI);
        this.#turn = (flip.back ? -1 : 1) * a * 2 * Math.PI;
        quick = 30;
      }
    } else if (phase === "rolls") {
      const p = Math.min(1, leap.t / ROLLS);
      this.#set(SINKS);
      this.#set(this.#side(ROUND), ease(0, 0.16, p));
      this.#set(SINKS, ease(0.7, 0.9, p));
      this.#turn = (p * 0.9 + 0.1 * ease(0, 1, p)) * 2 * Math.PI;
      // Over a shoulder, and not over the head.
      this.#aside = Math.sin(Math.PI * p) * 0.5 * (leap.count % 2 ? 1 : -1);
      free = 1;
      quick = 26;
      much = 1 - ease(0.86, 1, p);
    } else if (phase === "lands") {
      const p = Math.min(1, leap.t / LANDS);
      const runs = now.speed > RUNS;
      this.#set(SINKS);
      much = (runs ? 0.34 : 0.45 + 0.55 * leap.hard) * ease(0, 0.1, p + 0.06) * (1 - ease(0.2, 1, p));
      quick = 22;
    } else much = 0;
    if (!this.#clear)
      for (const j of JOINTS) {
        const at = this.#pose.get(j) as Quaternion;
        // The first time it starts from where the body is.
        if (this.#much < 0.02) at.copy(this.#body.joint(j).quaternion);
        at.slerp(this.#goal.get(j) as Quaternion, 1 - Math.exp(-dt * quick));
      }
    const rate = phase === "lands" ? 40 : phase === "ground" ? 12 : 30;
    this.#much += (much - this.#much) * (1 - Math.exp(-dt * rate));
    this.#free += (free - this.#free) * (1 - Math.exp(-dt * 26));
    this.#grip += ((climb ? 1 : 0) - this.#grip) * (1 - Math.exp(-dt * (climb ? 11 : 20)));
    if (this.#much < 0.005) {
      this.#much = 0;
      return;
    }
    for (const j of JOINTS) this.#body.joint(j).quaternion.slerp(this.#pose.get(j) as Quaternion, this.#much);
    if (this.#turn || this.#aside) {
      const hips = this.#body.joint("Hips");
      hips.quaternion.premultiply(q.setFromAxisAngle(ACROSS, this.#turn));
      if (this.#aside) hips.quaternion.premultiply(q.setFromAxisAngle(AHEAD, this.#aside));
    }
  }

  place(hips: Vector3) {
    const { now } = this;
    if (!now || this.#much <= 0) return;
    const { leap, climb } = now.moves;
    if (climb) {
      // The body swings a little to the hand that holds.
      const { LeftHand: l, RightHand: r } = climb.limbs;
      const sway = Math.max(-0.06, Math.min(0.06, (l.v - r.v) * -0.12));
      hips.lerp(v.set(sway, this.#high, 0), this.#free);
      return;
    }
    const k = this.#free * this.#much;
    v.set(0, this.#high * 0.98, 0);
    if (this.#turn) {
      // Around the middle of the body, and not around the hips.
      const small = leap.flip ? ease(0, 0.3, Math.min(leap.flip.t, leap.flip.long - leap.flip.t) * 4) : 1;
      v2.copy(MIDDLE).multiplyScalar(small);
      v.add(v2);
      v.sub(v2.applyAxisAngle(ACROSS, this.#turn));
    }
    hips.lerp(v, k);
    if (leap.phase === "air" && leap.high > 0.9) return;
    // Nothing goes into the ground, and a roll lies on it.
    const bone = this.#body.joint("Hips");
    bone.position.copy(hips);
    const { group } = this.#body;
    group.updateMatrixWorld(true);
    const floor = group.getWorldPosition(v2).y - leap.high;
    let low = 9;
    for (const [b, at, thick] of this.#touches)
      low = Math.min(low, b.localToWorld(v.copy(at)).y - thick * this.#tall - floor);
    low /= this.#tall;
    if (leap.phase === "rolls") hips.y -= low * ease(0, 0.06, leap.t) * this.#much;
    else if (low < 0) hips.y -= low;
  }

  hold() {
    const climb = this.now?.moves.climb;
    if (!climb || this.#grip < 0.02) return;
    const { turn } = climb.wall;
    const side = this.#counted.side();
    const dir = (x: number, y: number, z: number, out: Vector3) =>
      out.set(x, y, z).applyAxisAngle(UP, turn - side);
    for (const l of LIMBS) {
      const s = climb.limbs[l];
      const hand = l.endsWith("Hand");
      const at = this.#counted.in(v3.set(...climb.held(l, hand ? 0.025 : 0.02)));
      const name = (l.startsWith("Left") ? "Left" : "Right") as Side;
      // One looks at the wall: what is to the left of the body is to the left of the wall.
      const w = name === "Left" ? -1 : 1;
      if (hand) {
        const h = this.#hold[name];
        h.at.copy(at);
        dir(-0.16 * w, 1, -0.12, h.along).normalize();
        dir(0, -0.1, -1, h.palm).normalize();
        h.from = [0.1, 0, 0.012];
        dir(0.75 * w, -0.9, 0.35, h.elbow);
        this.#hands.hold(name, h, this.#grip);
        const open = s.k < 1 ? 0.4 : 1;
        for (const f of ["Index", "Middle", "Ring", "Pinky"] as const)
          this.#hands.bend(name, f, [12 * open, 34 * open, 26 * open], this.#grip);
      } else {
        // The toes are on the wall, and the heel is out and a little down.
        const toes = dir(0.3 * w, 0.34, -1, v4).normalize();
        const long = this.#body.at("LeftToeBase").z * this.#tall * 1.55;
        const ankle = v5.copy(at).addScaledVector(toes, -long);
        ankle.y += 0.06 * this.#tall;
        this.#hands.foot(name, ankle, toes, dir(0.85 * w, 0.5, -0.25, v6), this.#grip);
      }
    }
  }
}
const DEG = Math.PI / 180;
const ACROSS = new Vector3(1, 0, 0);
const AHEAD = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const q = new Quaternion();
const e = new Euler();
const [v, v2, v3, v4, v5, v6] = Array.from({ length: 6 }, () => new Vector3()) as [
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
  Vector3,
];
