import * as T from "three";
import { reach, Spring, turnX, turnY, turnZ } from "./limbs";
import { type Face, Mien } from "./mien";
import { type Joints, Puppet } from "./puppet";
import { Treat } from "./treat";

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
  /** How far it swings to a side while it does it. */
  rocks?: number;
  /** It does it with what it has in its hand already. */
  uses?: boolean;
}
/** Its arm, as long as it is when it hangs to its side. */
const ARM = { at: [0.145, 0.512, 0], fore: [0.326, 0.487, 0], hand: [0.4716, 0.52, 0] } as const;
/** From its wrist to the middle of its palm: along its fingers, and out of it. */
const PALM = [0.056, 0.022] as const;
const SIDES = [-1, 1] as const;
/** The middle of its face, as it sees it. */
const FACE = new T.Vector3(-0.06, 0.6, 0.05);
const AHEAD = new T.Vector3(0, 0, 1);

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
  #time = 0;
  #mood: Mood = "sits";
  #for = 0;
  /** As long as this is there its hands go where it says. */
  plays: Plays | null = null;
  #played = false;
  /** What it follows with its eyes, as the stand sees it. It is asked again for each picture. */
  sees: T.Vector3 | null = null;
  /** Something beside it that it holds on to while its hands are free, as it sees it. */
  holds: T.Vector3 | null = null;
  /** How fast what it sits on goes, sideways and to the front. Its tail is late. */
  readonly goes = new T.Vector2();

  readonly #back = new Spring([0, 0, 0, 0], 2.3, 0.5);
  readonly #look = new Spring([0.2, 0, 0], 3.1, 0.62);
  readonly #arms = SIDES.map((e) => new Spring([e * 0.2, 0.2, 0.25], 3.4, 0.62));
  readonly #wags = new Spring([0, 0], 1.1, 0.34);
  /** Hanging it swings around its shoulder, and its legs swing after that. */
  readonly #sways = new Spring([0], 0.8, 0.16);
  readonly #legs = [new Spring([0], 1.15, 0.2), new Spring([0], 1.35, 0.24)] as const;
  readonly #mien = new Mien();
  readonly #treat = new Treat();
  /** Where its basket is, as it sees that. */
  readonly keeps = new T.Vector3(0.5, 0.42, 0);
  /** How fast its free hand goes to a side: what it hangs on feels that. */
  pulls = 0;
  readonly #gaze = new Spring([0, 0], 4.2, 0.8);
  readonly #jaw = new Spring([0], 7, 0.8);
  readonly #turns = SIDES.map(() => new T.Quaternion());
  readonly #palms = SIDES.map((e) => v(e * 0.2, 0.2, 0.25));
  /** When it blinks. */
  #blinks = 2;
  #were: number[][] = [];

  readonly #puppet: Puppet;
  /** `puppet`: its painted parts. */
  constructor(calm: boolean, puppet: Puppet) {
    this.#calm = calm;
    this.#puppet = puppet;
    this.group.rotation.order = "YXZ";
    this.step(0, 0);
  }
  /** It hangs by its right hand, so it does everything with the left one. */
  get hung() {
    return !!this.holds;
  }
  /** Where it holds its hand when it waits for something, as what it sits on sees it. */
  get hand() {
    return this.out((this.hung ? LEFT : WAITS).clone().add(v(0, 0.06, 0.02)));
  }
  /** A point that it sees, as the stand does. */
  out(p: T.Vector3) {
    const { scale, quaternion, position } = this.group;
    return p.multiplyScalar(scale.x).applyQuaternion(quaternion).add(position);
  }
  /** To which side and how high that is, from its face. What is right before its mouth it can't look at. */
  #follows(): [number, number] {
    const flown = this.hung ? this.#treat.flown : null;
    const own = flown ? this.treat : null;
    const { scale, quaternion, position } = this.group;
    const at =
      own ??
      this.sees?.clone().sub(position).applyQuaternion(quaternion.clone().invert()).divideScalar(scale.x);
    this.sees = null;
    if (!at) return [0, 0];
    at.sub(FACE);
    const much = ease(upto1(at.length() / 0.42)) / Math.max(1e-3, at.length());
    return [at.x * much, at.y * much];
  }
  /** Its body hangs from its shoulder, and everything on it swings with that. */
  #swung(p: T.Vector3) {
    const at = this.hung ? (Puppet.SHOULDERS[1] as T.Vector3) : Puppet.SEAT;
    return p
      .sub(at)
      .applyAxisAngle(AHEAD, this.#sways.now[0] ?? 0)
      .add(at);
  }
  /** What it has as long as it does nothing else: where that is, or null when it isn't seen. */
  get treat() {
    const k = this.#treat.flown;
    if (k === null) return null;
    const hand = this.palm.add(v(0, 0.07, 0.03));
    return k > 0 ? Treat.way(hand, this.keeps, k) : hand;
  }
  /** Its mouth, and what hangs on its head goes with it. */
  mouth(to = new T.Vector3()) {
    return this.#swung(to.copy(Puppet.MOUTH));
  }
  /** Where its lips are in its painted face, which goes up and down a little. */
  get lips() {
    const [nod = 0, side = 0] = this.#look.now;
    return this.#swung(Puppet.LIPS.clone().add(v(side * 0.05, -Math.max(-0.2, nod) * 0.05, 0)));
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
            ? v(-0.24, 0.34, 0.25).lerp(Puppet.LIPS.clone().add(v(-0.05, -0.12, 0.08)), up)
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
    if (this.hung) this.#treat.step(dt, this.idle, this.#calm, this.plays?.uses);
    const throws = this.hung ? this.#treat.throws : null;
    // First it gets rid of what it has, and then it does what it wants.
    if (throws) w.hands[0].copy(this.#swung(lifted(swings(throws))));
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
    const were = this.#arms.map((a) => [...a.now]);
    this.#arms.forEach((a, i) => {
      // What is far takes longer: a hand swings there, and is exact once it is near.
      const [x = 0, y = 0, z = 0] = arms[i] as number[];
      const far = Math.hypot(x - (a.now[0] ?? 0), y - (a.now[1] ?? 0), z - (a.now[2] ?? 0));
      const late = eager && !throws ? ease(upto1((far - 0.05) / 0.2)) : 0;
      a.often = eager ? 7.5 - 5.8 * late : this.#mood === "eats" ? 4.6 : 2.9;
      a.soft = eager ? 0.82 : 0.66;
      // It goes around its body and not through it.
      (arms[i] as number[])[0] = x + (SIDES[i] as number) * 0.4 * Math.max(0, far - 0.12);
    });
    const [gx, gy] = this.#follows();
    const far = [w.nod - gy * 0.55, w.side + gx * 0.9, w.tilt - gx * 0.3];
    if (live && dt > 0) {
      const [a, b] = this.#were;
      this.#back.step(dt, back);
      this.#look.step(dt, far, 0.5, this.#were[2]);
      this.#arms.forEach((s, i) => void s.step(dt, arms[i] as number[], eager ? 0 : 0.35, [a, b][i]));
      this.#wags.step(dt, [-this.goes.x * 0.5, -this.goes.y * 0.5]);
      this.#jaw.step(dt, [w.jaw]);
      this.#gaze.step(dt, [gx, gy]);
      this.pulls = ((this.#arms[0]?.now[0] ?? 0) - (were[0]?.[0] ?? 0)) / dt;
      // A hand that goes to one side pushes the body to the other.
      const [own, other] = this.#arms.map((a, i) => ((a.now[0] ?? 0) - (were[i]?.[0] ?? 0)) / dt);
      const [s = 0] = this.#sways.now;
      const lifts = ((this.#arms[0]?.now[1] ?? 0) - (were[0]?.[1] ?? 0)) / dt;
      const pushes = this.hung
        ? -(own as number) - lifts * 0.9
        : -((own as number) + (other as number)) * 0.5;
      this.#sways.push([pushes * dt * (this.hung ? 2.6 : 1.2)]);
      // Sitting it leans to where its hands go.
      const leans = this.hung
        ? 0
        : -0.3 * (((arms[0] as number[])[0] ?? 0) + ((arms[1] as number[])[0] ?? 0));
      const idles = 0.06 * Math.sin(t * 0.83) + 0.03 * Math.sin(t * 2.3);
      [this.#sways.often, this.#sways.soft] = this.hung ? [0.8, 0.16] : [1.3, 0.42];
      this.#sways.step(dt, [this.hung ? (this.plays?.rocks ?? 0) + idles : leans + idles * 0.35]);
      // They hang straight down when it leans, and get there late.
      const falls = this.hung ? -(this.group.rotation.z + s) * 0.75 : 0;
      this.#legs.forEach((leg, i) => {
        leg.push([
          (this.#sways.fast[0] ?? 0) * dt * (this.hung ? -5 : -2) + ((this.#back.fast[0] ?? 0) * dt) / 2,
        ]);
        leg.step(dt, [falls + 0.12 * Math.sin(t * (2.3 + 0.3 * i) + i * 1.9)]);
      });
    } else {
      this.#back.set(back);
      this.#look.set(far);
      this.#arms.forEach((s, i) => void s.set(arms[i] as number[]));
      this.#jaw.set([w.jaw]);
      this.#gaze.set([gx, gy]);
    }
    this.#were = [arms[0] as number[], arms[1] as number[], far];
    if (live) this.#blinks -= dt;
    if (this.#blinks < -0.11) this.#blinks = 1.6 + 2.6 * Math.abs(Math.sin(t * 33.1));
    this.#mien.step(dt, w.face, this.#blinks < 0, this.#jaw.now[0] ?? 0, this.#calm);
    this.#draws(w, live ? 1 - Math.exp(-dt * 16) : 1, dt);
  }
  /** Where its joints are then, and it is drawn there. */
  #draws(w: Wants, k: number, dt: number) {
    const [up = 0, lean = 0, turn = 0, roll = 0] = this.#back.now;
    const chest = turnY(turn)
      .multiply(turnX(0.18 + lean))
      .multiply(turnZ(roll * 2));
    const [nod = 0, side = 0, tilt = 0] = this.#look.now;
    const t = this.#calm ? 1 : this.#time;
    const { hung } = this;
    const sways = this.#sways.now[0] ?? 0;
    const late = hung ? (this.#sways.fast[0] ?? 0) : 0;
    // The arm with the apple is a painting of its own. It is there when its hand is where that was painted.
    const rests = hung && this.#puppet.apple ? this.#treat.lies : null;
    const leaves = hung && this.#puppet.apple && this.#treat.throws;
    const seen = rests !== null ? (this.#calm ? 1 : upto1(rests / 0.08)) : leaves ? 1 : 0;
    const j: Joints = {
      up: hung ? 0 : up * 0.5,
      head: { side, nod, tilt },
      arms: [],
      // Each part of it does what the one before did a moment ago.
      tail: Array.from(
        { length: 9 },
        (_, i) =>
          (0.07 + 0.018 * i) * Math.sin(t * 2.5 - i * 0.7) +
          0.05 * Math.sin(t * 0.61 - i * 0.3) +
          ((this.#wags.now[0] ?? 0) - late * 0.9) * 0.2,
      ),
      mien: this.#mien,
      sways,
      legs: this.#legs.map((l) => l.now[0] ?? 0) as [number, number],
      gaze: this.#gaze.now as unknown as [number, number],
      breath: this.#calm ? 0 : Math.sin(t * 2.1),
      hangs: hung,
      has:
        seen > 0
          ? {
              turns: leaves ? swings(leaves) : seen * (0.06 * Math.sin(t * 0.9) - 0.16 * Math.max(0, nod)),
              seen,
            }
          : null,
      flies: null,
      half: null,
    };
    SIDES.forEach((e, i) => {
      const shoulder = this.#swung((Puppet.SHOULDERS[i] as T.Vector3).clone());
      // Painted it hangs, with its shoulders up at its ears. Sitting they are lower, and further apart.
      if (!hung) shoulder.add(v(e * 0.02, -0.06, 0));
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
      // It lies in its palm, so that one sees the star in it.
      if (this.#mood === "eats" && !this.plays) j.half = palm.clone().add(v(0, 0.05, 0));
    });
    const flown = hung && this.#puppet.apple ? this.#treat.flown : null;
    if (flown !== null && seen < 1) j.flies = { at: this.treat as T.Vector3, turns: -flown * Math.PI * 2 };
    this.group.updateWorldMatrix(true, false);
    this.#puppet.draw(j, this.group.matrixWorld, this.#calm ? 0 : dt);
  }
}
/** How far the arm with the apple is turned when it throws that: down first, and then up. */
const swings = ({ dips, lets }: { dips: number; lets: number }) =>
  0.16 * ease(dips) * (1 - lets) - 0.62 * lets ** 1.4;
/** Where its hand is then. */
const lifted = (turn: number) => {
  const at = Puppet.SHOULDERS[0] as T.Vector3;
  return Puppet.HAS.clone().sub(at).applyAxisAngle(AHEAD, turn).add(at);
};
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
