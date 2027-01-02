import * as T from "three";
import type { Craft } from "./craft";
import { appleHalf, blush, face, starred } from "./fruits";
import { thing } from "./inked";
import { reach, Spring, turnX, turnY, turnZ } from "./limbs";
import { type Face, type Joints, Puppet } from "./puppet";

// How the small monkey lives: what it does with its hands, its back, its tail and its face. Everything it does has weight: it
// gathers before it goes, goes a little too far, and its tail comes after.

/** What it is doing: it looks around, takes apples up into its basket, or eats the half that one gave it. */
export type Mood = "sits" | "takes" | "waits" | "eats";
export type Way = readonly [x: number, y: number, z: number];

/** What it does with its hands for now: where each of them is, as the monkey sees it, and how it holds its head. */
export interface Plays {
  left: T.Vector3;
  right: T.Vector3;
  /** Down, to its left, and to a side. */
  nod: number;
  side: number;
  tilt: number;
  /** How far it leans to the front. */
  lean?: number;
  /** What its face does meanwhile. */
  face?: Face;
  /** Which way each palm looks, and how far its fingers are closed, from 0 to 1. */
  palms?: { left?: Way; right?: Way };
  grips?: { left?: number; right?: number };
}
/** Its arm, as long as it is when it hangs to its side. */
const ARM = { at: [0.145, 0.512, 0], fore: [0.326, 0.487, 0], hand: [0.4716, 0.52, 0] } as const;
/** From its wrist to the middle of its palm: along its fingers, and out of it. */
const PALM = [0.056, 0.022] as const;
const SIDES = [-1, 1] as const;

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const of = (p: Way) => v(...p);
const mirrored = ([x, y, z]: Way, e: number) => v(x * e, y, z);
const ease = (k: number) => k * k * (3 - 2 * k);
const upto1 = (k: number) => Math.min(1, Math.max(0, k));

/** Everything one decides about it for one picture. Two hands: the one at x below zero, and the other one. */
interface Wants {
  hands: readonly [T.Vector3, T.Vector3];
  palms: readonly [Way | null, Way | null];
  grips: readonly [number, number];
  nod: number;
  side: number;
  tilt: number;
  lean: number;
  turn: number;
  face: Face;
  jaw: number;
}

export class Monkey {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #half: T.Group;
  #time = 0;
  #mood: Mood = "sits";
  #for = 0;
  /** As long as this is there its hands go where it says. */
  plays: Plays | null = null;
  #played = false;
  /** Something beside it that it holds on to while its hands are free, as it sees it. */
  holds: T.Vector3 | null = null;
  /** How fast what it sits on goes, sideways and to the front. Its tail is late. */
  readonly goes = new T.Vector2();

  readonly #back = new Spring([0, 0, 0, 0], 2.3, 0.5);
  readonly #look = new Spring([0.2, 0, 0], 3.1, 0.62);
  readonly #arms = SIDES.map((e) => new Spring([e * 0.2, 0.2, 0.25], 3.4, 0.62));
  readonly #wags = new Spring([0, 0], 1.1, 0.34);
  readonly #jaw = new Spring([0], 7, 0.8);
  readonly #turns = SIDES.map(() => new T.Quaternion());
  readonly #palms = SIDES.map((e) => v(e * 0.2, 0.2, 0.25));
  /** When it blinks. */
  #blinks = 2;
  #were: number[][] = [];

  readonly #puppet: Puppet;
  /** `puppet`: its painted parts. */
  constructor(craft: Craft, calm: boolean, puppet: Puppet) {
    this.#calm = calm;
    this.#puppet = puppet;
    this.group.rotation.order = "YXZ";
    this.#half = new T.Group();
    this.#half.add(
      thing(craft, appleHalf(), { map: blush(craft), shine: 0.9, line: 0.001 }),
      thing(craft, face(), { map: starred(craft), matte: true, line: 0 }),
    );
    this.#half.scale.setScalar(0.17);
    this.#half.visible = false;
    this.group.add(this.#half);
    this.step(0, 0);
  }
  /** It hangs by its right hand, so it does everything with the left one. */
  get hung() {
    return !!this.holds;
  }
  /** Where it holds its hand when it waits for something, as what it sits on sees it. */
  get hand() {
    return (this.hung ? LEFT : WAITS)
      .clone()
      .add(v(0, 0.06, 0.02))
      .multiplyScalar(this.group.scale.x)
      .add(this.group.position);
  }
  /** Its mouth, and what hangs on its head goes with it. */
  mouth(to = new T.Vector3()) {
    return to.copy(Puppet.MOUTH);
  }
  /** It only looks around. */
  get idle() {
    return !this.plays && this.#mood === "sits";
  }
  /** And its left hand, wherever that is now. */
  get palm() {
    return (this.#palms[0] as T.Vector3).clone();
  }
  /** The other one. */
  get other() {
    return (this.#palms[1] as T.Vector3).clone();
  }
  do(mood: Mood) {
    if (mood === this.#mood) return;
    this.#mood = mood;
    this.#for = 0;
  }
  /** It jumps a little where it sits. */
  hops(much = 1) {
    if (!this.#calm) this.#back.push([1.1 * much, 0, 0, 0]);
  }

  /** What it does with itself as long as nobody asks it for something. */
  #sits(look: number): Wants {
    const t = this.#calm ? 2 : this.#time;
    if (this.holds) {
      // It hangs by one hand, and has an apple in the other. Now and then it looks at that, and lifts it a little.
      const sees = ease(upto1(((t % 9) - 5) / 0.5)) * (1 - ease(upto1(((t % 9) - 7.4) / 0.5)));
      return {
        hands: [
          Puppet.HAS.clone().add(v(0.03 * sees, 0.06 * sees + 0.006 * Math.sin(t * 2.1), 0)),
          this.holds,
        ],
        palms: [[0.1, 0.95, 0.3], null],
        grips: [0.2, 1],
        nod: 0.1 * sees + 0.04 * Math.sin(t * 0.8),
        side: -0.1 - 0.1 * sees + 0.06 * Math.sin(t * 0.47) + Math.max(0, look - 0.3) * 0.6,
        tilt: 0.05 * Math.sin(t * 0.6) + 0.06 * sees,
        lean: 0,
        turn: 0,
        face: sees > 0.6 ? "happy" : "smile",
        jaw: 0,
      };
    }
    // For a while it holds its chin and thinks along, and then it looks around.
    const round = t % 13;
    const thinks = ease(upto1((round - 1.5) / 0.5)) * (1 - ease(upto1((round - 7.5) / 0.5)));
    const scratch = ease(upto1((round - 9.6) / 0.35)) * (1 - ease(upto1((round - 11.2) / 0.4)));
    const rubs = scratch * Math.sin(t * 21) * 0.022;
    const knee = v(-0.17, 0.2, 0.25);
    const chin = v(-0.035, 0.515, 0.2);
    const ear = v(-0.2, 0.69 + rubs, 0.03);
    const left = knee.lerp(chin, thinks).lerp(ear, scratch);
    const right = v(0.17, 0.2, 0.25);
    return {
      hands: [left, right],
      palms: [thinks > 0.5 ? [0.45, 0.75, -0.2] : scratch > 0.5 ? [1, 0, 0.1] : null, null],
      grips: [0.35 + 0.35 * thinks + 0.2 * scratch, 0.35],
      nod: 0.04 + 0.14 * thinks + 0.06 * Math.sin(t * 0.8),
      side: look * 0.5 + (1 - thinks) * 0.25 * Math.sin(t * 0.47),
      tilt: 0.1 * Math.sin(t * 0.6) + 0.13 * thinks - 0.22 * scratch,
      lean: 0.1 * thinks,
      turn: 0,
      face: thinks > 0.5 ? "thinks" : scratch > 0.5 ? "happy" : "smile",
      jaw: 0,
    };
  }
  #wants(look: number): Wants {
    const w = this.#free(look);
    // One hand does what the other would have done.
    const { holds } = this;
    return holds ? { ...w, hands: [w.hands[0], holds], grips: [w.grips[0], 1], turn: 0 } : w;
  }
  #free(look: number): Wants {
    const { plays, hung } = this;
    const t = this.#for;
    if (plays) {
      const { left, right, nod, side, tilt, lean = 0, palms = {}, grips = {} } = plays;
      const open = plays.face === "open";
      return {
        hands: [left, right],
        palms: [palms.left ?? null, palms.right ?? null],
        grips: [grips.left ?? 0.3, grips.right ?? 0.3],
        nod,
        side,
        tilt,
        lean,
        // The shoulder of the hand that goes further goes with it.
        turn: (right.z - left.z) * 0.55,
        face: plays.face ?? "smile",
        jaw: open ? 1 : 0,
      };
    }
    if (this.#mood === "takes") {
      // One hand after the other goes down, and up over its shoulder.
      const at = (k: number) => {
        const up = 0.5 - 0.5 * Math.cos(k);
        return v(0, 0.02 + 0.58 * up, 0.42 - 0.2 * up);
      };
      const k = this.#calm ? 0 : t * 13;
      const [a, b] = [at(k), at(k + Math.PI)];
      return {
        hands: [hung ? a.multiply(v(0, 0.8, 1)).add(v(-0.3, 0.1, 0)) : a.setX(-0.16), b.setX(0.2)],
        palms: [null, null],
        grips: [0.7, 0.7],
        nod: 0.42,
        side: 0.14 * Math.sin(k),
        tilt: 0,
        lean: 0.42,
        turn: 0.3 * Math.sin(k),
        face: "open",
        jaw: 0.75,
      };
    }
    if (this.#mood === "waits")
      return {
        hands: [hung ? LEFT : v(-0.17, 0.2, 0.25), WAITS],
        palms: [hung ? [0.1, 0.95, 0.25] : null, [-0.1, 0.95, 0.25]],
        grips: [hung ? 0.12 : 0.35, 0.12],
        nod: 0.24,
        side: look * 0.4,
        tilt: 0.13,
        lean: 0.14,
        turn: 0.2,
        face: "open",
        jaw: 0.7,
      };
    if (this.#mood === "eats") {
      // It brings it up, bites, and chews with its hand down.
      const k = this.#calm ? 1 : (t % 1.35) / 1.35;
      const up = ease(upto1(k / 0.2)) * (1 - ease(upto1((k - 0.42) / 0.16)));
      const bites = upto1((k - 0.13) / 0.07) * (1 - upto1((k - 0.27) / 0.06));
      const chews = k > 0.45 ? Math.max(0, Math.sin(t * 17)) * 0.25 : 0;
      const at = v(0.08, 0.42, 0.25).lerp(v(0.012, 0.535, 0.262), up);
      return {
        hands: [
          hung
            ? v(-0.24, 0.34, 0.25).lerp(Puppet.MOUTH.clone().add(v(-0.05, -0.05, 0.05)), up)
            : v(-0.17, 0.2, 0.25),
          at,
        ],
        palms: [hung ? [0.25, 0.45, -0.9] : null, [-0.25, 0.45, -0.9]],
        grips: [hung ? 0.3 : 0.35, 0.62],
        nod: 0.1 + 0.12 * up,
        side: 0.05,
        tilt: 0.06 * Math.sin(t * 3),
        lean: 0.06 * up,
        turn: 0.12,
        face: bites > 0.3 ? "open" : "happy",
        jaw: Math.max(bites, chews),
      };
    }
    return this.#sits(look);
  }
  /** `look`: to which side whoever plays is, from -1 to 1. */
  step(dt: number, look: number) {
    this.#time += dt;
    this.#for += dt;
    const t = this.#time;
    const live = this.#calm ? 0 : 1;
    const w = this.#wants(look);
    const plays = !!this.plays;
    if (plays !== this.#played) {
      // It gathers itself before it does something.
      this.#played = plays;
      if (live) this.#back.push([-0.45, 0.5, 0, 0]);
    }
    const breath = live * Math.sin(t * 2.1);
    const arms = w.hands.map((h) => h.toArray());
    const back = [0.004 * breath, w.lean + 0.012 * breath, w.turn, -0.06 * w.tilt];
    const eager = plays || this.#mood === "takes";
    for (const a of this.#arms) {
      a.often = eager ? 7.5 : this.#mood === "eats" ? 4.6 : 2.9;
      a.soft = eager ? 0.82 : 0.66;
    }
    const far = [w.nod, w.side, w.tilt];
    if (live && dt > 0) {
      const [a, b] = this.#were;
      this.#back.step(dt, back);
      this.#look.step(dt, far, 0.5, this.#were[2]);
      this.#arms.forEach((s, i) => void s.step(dt, arms[i] as number[], eager ? 0 : 0.35, [a, b][i]));
      this.#wags.step(dt, [-this.goes.x * 0.5, -this.goes.y * 0.5]);
      this.#jaw.step(dt, [w.jaw]);
    } else {
      this.#back.set(back);
      this.#look.set(far);
      this.#arms.forEach((s, i) => void s.set(arms[i] as number[]));
      this.#jaw.set([w.jaw]);
    }
    this.#were = [arms[0] as number[], arms[1] as number[], far];
    if (live) this.#blinks -= dt;
    if (this.#blinks < -0.11) this.#blinks = 1.6 + 2.6 * Math.abs(Math.sin(t * 33.1));
    this.#draws(w, live ? 1 - Math.exp(-dt * 16) : 1);
  }
  /** Where its joints are then, and it is drawn there. */
  #draws(w: Wants, k: number) {
    const [up = 0, lean = 0, turn = 0, roll = 0] = this.#back.now;
    const chest = turnY(turn)
      .multiply(turnX(0.18 + lean))
      .multiply(turnZ(roll * 2));
    const [nod = 0, side = 0, tilt = 0] = this.#look.now;
    const t = this.#calm ? 1 : this.#time;
    const { idle, hung } = this;
    const open = (this.#jaw.now[0] ?? 0) > 0.28;
    const j: Joints = {
      up: hung ? 0 : up * 0.5,
      head: { side, nod, tilt },
      arms: [],
      // Each part of it does what the one before did a moment ago.
      tail: Array.from(
        { length: 9 },
        (_, i) => 0.045 * Math.sin(t * 1.5 - i * 0.62) + (this.#wags.now[0] ?? 0) * 0.12,
      ),
      face: open ? "open" : this.#blinks < 0 ? "blink" : w.face === "open" ? "smile" : w.face,
      hangs: hung,
      has: hung && idle && this.#puppet.apple ? 0.05 * Math.sin(t * 0.9) - 0.1 * Math.max(0, nod) : null,
    };
    SIDES.forEach((e, i) => {
      const shoulder = (Puppet.SHOULDERS[i] as T.Vector3).clone();
      const to = of(this.#arms[i]?.now as unknown as Way);
      const out = to.clone().sub(shoulder);
      // A shoulder goes a little to where its hand goes.
      shoulder.addScaledVector(out.clone().normalize(), 0.035 * upto1((out.length() - 0.22) / 0.2));
      const held = hung && i === 1;
      const n = of(w.palms[i] ?? (held ? [e * 0.85, 0.05, -0.5] : lies(e, to, out))).normalize();
      const f = held
        ? v(e, -0.1, 0.2)
        : out
            .clone()
            .normalize()
            .multiplyScalar(0.75)
            .add(v(0, 0.35, 0.3));
      const hand = this.#turns[i] as T.Quaternion;
      hand.slerp(handOf(e, f, n), k);
      const grip = v(e * PALM[0], -0.012, PALM[1]).applyQuaternion(hand);
      const a0 = mirrored(ARM.fore, e).sub(mirrored(ARM.at, e));
      const b0 = mirrored(ARM.hand, e).sub(mirrored(ARM.fore, e));
      // The arm that it hangs by is nearly straight.
      const bends = held ? v(0.9, -0.2, 0) : v(e * 0.75, -0.9, -0.55);
      const [upper, lower, wrist] = reach(shoulder, to.clone().sub(grip), bends, a0, b0, chest);
      const palm = (this.#palms[i] as T.Vector3).copy(wrist).add(grip);
      j.arms.push({
        shoulder: upper.at,
        elbow: lower.at,
        wrist,
        palm: palm.clone(),
        ahead: v(e, 0, 0).applyQuaternion(hand),
        shut: w.grips[i] as number,
      });
      if (i !== (hung ? 0 : 1)) return;
      this.#half.visible = this.#mood === "eats" && !this.plays;
      this.#half.position.copy(wrist).add(v(e * 0.06, -0.01, 0.055).applyQuaternion(hand));
      this.#half.quaternion.setFromUnitVectors(v(0, 1, 0), v(-0.15, 0.25, 0.95).normalize());
    });
    this.group.updateWorldMatrix(true, false);
    this.#puppet.draw(j, this.group.matrixWorld);
  }
}
/** Its right hand is open there, and waits. */
const WAITS = v(0.17, 0.46, 0.35);
/** And its left one, when it hangs by the other. */
const LEFT = v(-0.36, 0.42, 0.3);

/** Which way a palm looks when nobody says it: down on what is low, up in front of it, and ahead when it is high. */
function lies(e: number, to: T.Vector3, out: T.Vector3): Way {
  if (to.y < 0.24) return [-e * 0.35, -0.9, 0.1];
  const high = upto1((to.y - 0.5) / 0.15);
  const ahead = upto1(out.z / 0.2);
  return [-e * (0.75 - 0.5 * ahead), 0.9 - 0.85 * high, 0.2 + 0.8 * high];
}
const A = new T.Matrix4();
const B = new T.Matrix4();
/** A hand whose fingers point along `f` and whose palm looks along `n`. Its thumb is where it has to be then. */
function handOf(e: number, f: T.Vector3, n: T.Vector3) {
  const ahead = f.addScaledVector(n, -f.dot(n));
  if (ahead.lengthSq() < 1e-4) ahead.set(0, 0, 1).addScaledVector(n, -n.z);
  ahead.normalize();
  const thumb = new T.Vector3().crossVectors(ahead, n).multiplyScalar(-e);
  A.makeBasis(ahead, thumb, n);
  B.makeBasis(v(e, 0, 0), v(0, 1, 0), v(0, 0, 1)).transpose();
  return new T.Quaternion().setFromRotationMatrix(A.multiply(B));
}
