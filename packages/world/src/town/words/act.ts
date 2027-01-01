import { Vector3 } from "three";
import { FINGERS, Hands, newHold, type Side } from "../../characters/hands";
import { type Bend, clamp } from "../../characters/motion";
import type { Doer, Doing } from "../../characters/strike";

/** What somebody in a talk does with the body. */
export type Deed =
  | "wave"
  | "scratch"
  | "give"
  | "take"
  | "belly"
  | "yawn"
  | "joy"
  | "stop"
  | "point"
  | "beat"
  | "lean"
  | "nod"
  | "shake"
  | "tilt"
  | "chest";
type Three = readonly [number, number, number];
/** A hand that is held somewhere, in metres of the resting body: to its own side, up, and ahead. */
interface Held {
  at: Three;
  /** From the wrist to the knuckles, out of the palm, and where the elbow goes. */
  along: Three;
  palm: Three;
  elbow: Three;
  /** How far the fingers are closed, in degrees. */
  curl?: number;
  /** The point of the hand that is there, from the wrist (`Hold.from`). */
  from?: Three;
}
const SIDES = ["Left", "Right"] as const;
/** Each deed comes and goes so fast, in parts of it a second. */
const FAST = 3.2;
const UP = new Vector3(0, 1, 0);
const [ahead, right, there] = [new Vector3(), new Vector3(), new Vector3()];

/** The one who talks or listens, with the whole body: the mouth, the head, the back and the hands. */
export class Act implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  /** How far the mouth is open now, how glad it is, how wide the eyes are, and how far they are closed. */
  mouth = 0;
  smile = 0.5;
  wide = 0;
  eyes = 0;
  /** The hand that waves and plays along: the one that is seen. */
  side: Side = "Right";
  /** What is pointed at, or where the hand gives or takes, in the world. */
  readonly at = new Vector3();
  /** Where the right hand is now. */
  readonly hand = new Vector3();
  readonly #goal = new Map<Deed, number>();
  readonly #is = new Map<Deed, number>();
  readonly #o: Doer;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };
  #t = 0;
  #open = 0;

  constructor(o: Doer) {
    this.#o = o;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  /** Does only these from now on. `calm`: at once. */
  does(all: readonly Deed[], calm = false) {
    for (const k of this.#goal.keys()) this.#goal.set(k, 0);
    for (const k of all) this.#goal.set(k, 1);
    if (calm) for (const [k, v] of this.#goal) this.#is.set(k, v);
  }
  /** How much of it there is, from 0 to 1. */
  #now(k: Deed) {
    const x = this.#is.get(k) ?? 0;
    return x * x * (3 - 2 * x);
  }
  pose(bend: Bend, dt: number) {
    this.#t += dt;
    for (const [k, goal] of this.#goal) {
      const x = this.#is.get(k) ?? 0;
      this.#is.set(k, x + clamp(goal - x, -dt * FAST, dt * FAST));
    }
    this.#leans(bend);
    const { body } = this.#o;
    this.#open += (this.mouth - this.#open) * (1 - Math.exp(-dt * 30));
    // Who is very glad laughs, also without a word.
    const laughs = this.smile > 0.8 ? (this.smile - 0.8) * 3.4 : 0;
    body.mouth(clamp(Math.max(this.#open, laughs), 0, 1));
    body.shape("wide", Math.max(this.wide, this.#now("joy") * 0.4));
    if (this.eyes > 0.1) {
      body.shape("blinkL", this.eyes);
      body.shape("blinkR", this.eyes);
    }
  }
  /** The head and the back. */
  #leans(bend: Bend) {
    const t = this.#t;
    const n = (k: Deed) => this.#now(k);
    const s = this.side === "Right" ? 1 : -1;
    bend("Head", 7 * Math.sin(t * 7.5) * n("nod"), 0, 0);
    bend("Head", 0, 13 * Math.sin(t * 6.5) * n("shake"), 0);
    bend("Head", 2, 0, -11, n("tilt"));
    bend("Neck", 0, 0, -5, n("tilt"));
    bend("Head", 3, 0, 12 * s, n("scratch"));
    bend("Neck", 2, 0, 5 * s, n("scratch"));
    bend("Spine2", 0, 0, 3 * s, n("scratch"));
    bend("Spine1", 5, 0, 0, n("lean"));
    bend("Spine2", 5, 0, 0, n("lean"));
    bend("Head", -6, 0, 0, n("lean"));
    bend("Spine2", -6, 0, 0, n("yawn"));
    bend("Head", -13, 0, 9, n("yawn"));
    bend("Spine2", -5, 0, 0, n("joy"));
    bend("Head", -7, 0, 5 * Math.sin(t * 5), n("joy"));
    bend("Spine1", 7, 0, 0, n("belly"));
    bend("Head", 9, 0, -7, n("belly"));
    bend("Spine1", 3, 0, 0, n("give"));
    bend("Spine1", 2, 0, 0, n("take"));
  }
  /** A direction of the body, out to the side `s`, up and ahead, in the world. */
  #way(out: Vector3, [r, u, f]: Three, s = 1) {
    return out
      .set(0, 0, 0)
      .addScaledVector(right, r * s)
      .addScaledVector(UP, u)
      .addScaledVector(ahead, f)
      .normalize();
  }
  #hold(side: Side, k: Deed, { at, along, palm, elbow, curl = 12, from = [0.08, 0, 0] }: Held) {
    const much = this.#now(k);
    if (much <= 0) return;
    const { body, tall } = this.#o;
    const s = side === "Left" ? -1 : 1;
    const h = this.#holds[side];
    h.at
      .copy(body.group.position)
      .addScaledVector(right, at[0] * s * tall)
      .addScaledVector(UP, at[1] * tall)
      .addScaledVector(ahead, at[2] * tall);
    this.#way(h.along, along, s);
    this.#way(h.palm, palm, s);
    this.#way(h.elbow, elbow, s);
    h.from = from;
    this.#hands.hold(side, h, much);
    FINGERS.forEach((f, i) => {
      this.#hands.bend(side, f, [curl * (0.7 + i * 0.14), curl * 1.2, curl * 0.8], much);
    });
  }
  hold() {
    const { body } = this.#o;
    const t = this.#t;
    const { side } = this;
    body.group.getWorldDirection(ahead);
    right.crossVectors(ahead, UP).normalize();
    const head = body.at("Head").y;
    this.#hold(side, "beat", {
      at: [0.25, head - 0.46 + 0.03 * Math.sin(t * 5.2), 0.24 + 0.03 * Math.sin(t * 3.7)],
      along: [0.25, 0.25, 1],
      palm: [-0.35, 1, 0.1],
      elbow: [0.6, -1, -0.5],
      curl: 22,
    });
    this.#hold(side, "wave", {
      at: [0.4 + 0.06 * Math.sin(t * 9), head + 0.04, 0.12],
      along: [0.18 + 0.35 * Math.sin(t * 9), 1, 0.05],
      palm: [0, 0, 1],
      elbow: [0.8, -1, 0],
      curl: 6,
    });
    this.#hold(side, "scratch", {
      at: [0.105 + 0.012 * Math.sin(t * 17), head + 0.165 + 0.012 * Math.sin(t * 17 + 1), 0],
      along: [-0.85, 0.45, -0.05],
      palm: [-0.35, -1, 0],
      elbow: [1, 0.25, 0.1],
      curl: 34,
      from: [0.15, 0, 0.015],
    });
    this.#hold(side, "chest", {
      at: [0.03, head - 0.25, 0.14],
      along: [-1, 0.3, 0.1],
      palm: [0, 0, -1],
      elbow: [1, -0.5, 0.1],
      curl: 10,
      from: [0.1, 0, 0.02],
    });
    // Before the mouth.
    this.#hold("Right", "yawn", {
      at: [0.035, head + 0.045, 0.19],
      along: [-0.5, 0.87, 0.02],
      palm: [-0.1, 0, -1],
      elbow: [0.9, -0.7, 0.2],
      curl: 14,
      from: [0.1, 0, 0],
    });
    this.#hold("Right", "stop", {
      at: [0.17, head - 0.17, 0.33],
      along: [0.08, 1, 0.1],
      palm: [0, 0.05, 1],
      elbow: [0.6, -1, 0],
      curl: 5,
    });
    for (const s of SIDES) {
      this.#hold(s, "joy", {
        at: [0.3 + 0.02 * Math.sin(t * 6), head + 0.2 + 0.03 * Math.sin(t * 12), 0.05],
        along: [0.2, 1, 0],
        palm: [-0.6, 0, 1],
        elbow: [1, -0.3, 0],
        curl: 62,
      });
      this.#hold(s, "belly", {
        at: [0.055, head - (s === "Left" ? 0.47 : 0.42), 0.15],
        along: [-1, s === "Left" ? 0.05 : -0.1, 0.12],
        palm: [0, 0, -1],
        elbow: [1, -0.4, 0.15],
        curl: 10,
        from: [0.09, 0, 0.02],
      });
    }
    this.#passes("give");
    this.#passes("take");
    this.#points();
    body.joint("RightHand").getWorldPosition(this.hand);
    this.hand.lerp(body.joint("RightHandMiddle1").getWorldPosition(there), 1.05);
  }
  /** The open right hand, with something on it. */
  #passes(k: "give" | "take") {
    const much = this.#now(k);
    if (much <= 0) return;
    const h = this.#holds.Right;
    h.at.copy(this.at);
    this.#way(h.along, [-0.15, 0.1, 1]);
    this.#way(h.palm, [-0.25, 1, 0.05]);
    this.#way(h.elbow, [0.5, -1, -0.3]);
    h.from = [0.1, 0, 0.035];
    this.#hands.hold("Right", h, much);
    for (const f of FINGERS) this.#hands.bend("Right", f, [24, 30, 16], much);
  }
  /** With the arm that is on that side. */
  #points() {
    const much = this.#now("point");
    if (much <= 0) return;
    const { body, tall } = this.#o;
    const side: Side = there.copy(this.at).sub(body.group.position).dot(right) > 0 ? "Right" : "Left";
    const h = this.#holds[side];
    body.joint(`${side}Arm`).getWorldPosition(there);
    h.along.copy(this.at).sub(there).normalize();
    h.at.copy(there).addScaledVector(h.along, 0.68 * tall);
    h.palm.set(0, -1, 0);
    this.#way(h.elbow, [0.6, -1, 0], side === "Left" ? -1 : 1);
    h.from = [0.17, 0.02, 0];
    this.#hands.hold(side, h, much);
    for (const f of FINGERS) this.#hands.bend(side, f, f === "Index" ? [3, 3, 2] : [66, 88, 52], much);
    this.#hands.lay(side, [0.66, 0.5, 0.56], [0.74, -0.2, 0.64], much);
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
