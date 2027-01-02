import * as T from "three";
import { type Point, pops } from "./bench";
import type { Craft } from "./craft";
import { arc, Feat, mix, type Troupe } from "./feat";
import { apple, blush } from "./fruits";
import { Crowd, thing } from "./inked";
import type { Monkey } from "./monkey";

// Whoever plays takes an apple out of the box and throws it to the monkey on the awning. It catches it with its mouth, and
// then it juggles with those that it took: exactly as many as in the task. The one in its mouth isn't one of them.

const REACH = 0.42;
const LIFT = 0.5;
/** The arm swings back, and lets go of it on the way up. */
const BACK = 0.3;
const LETS = 0.46;
const FLIES = 0.62;
const JOINS = 0.13;
const PLAYS = 3.6;
const ENDS = 0.5;
/** How wide it is in a hand, and in the air. */
const WIDE = 0.2;
const MOST = 9;
/** Where it is held, as whoever holds it sees it. */
const HELD: Point = [-0.2, 1.16, 0.34];
const DOWN: Point = [-0.27, 0.84, -0.12];
const LET: Point = [-0.17, 1.56, 0.46];
/** Half to the street, and half to the monkey. */
const SIDE = 1.95;
const M = new T.Matrix4();
const Q = new T.Quaternion();
const S = new T.Vector3();

export class Toss extends Feat {
  readonly feat = "toss";
  readonly spot = [-0.42, 3.9] as const;
  readonly near = new T.Vector3(-0.5, 0.75, 3.3);
  protected readonly next = { take: "grabs", throw: "throws" };
  /** Who catches it, and where its basket is. Whoever builds the cart says so. */
  monkey: Monkey | null = null;
  basket = new T.Vector3();
  readonly #one: T.Group;
  readonly #ring: Crowd;
  #name: T.Mesh | null = null;
  #named = 0;

  constructor(craft: Craft, calm: boolean, troupe: Troupe) {
    super(craft, calm, troupe);
    const skin = { shine: 0.9, map: blush(craft), line: 0.0012 };
    this.#one = thing(craft, apple(24), skin);
    this.#ring = new Crowd(craft, apple(), MOST, skin);
    this.b.group.add(this.#one, this.#ring.group);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (now === "take" || now === "grabs") return "take" as const;
    return now === "throw" || now === "throws" ? ("toss" as const) : null;
  }
  get under() {
    return this.b.now === "throw" ? { at: this.#one.position.clone(), wide: 0.85 } : null;
  }
  shot(upright: boolean): [Point, Point, number] {
    const near = ["take", "grabs"].includes(this.b.now);
    if (upright) return near ? [[1, 2.1, 8.2], [-0.1, 1.5, 3], 43] : [[0.3, 1.8, 9.3], [0.14, 2.3, 2.6], 45];
    return near ? [[1.5, 1.9, 7.6], [-0.1, 1.6, 2.8], 36] : [[0.9, 1.6, 8.8], [0.1, 2.4, 2.4], 36];
  }
  protected goes() {
    const { b } = this;
    if (b.now === "grabs") b.over(REACH + LIFT) && b.go("throw");
    else if (b.now === "throws") b.over(LETS + FLIES) && b.go("plays");
    else if (b.now === "plays") {
      this.got = true;
      b.over(PLAYS + this.#n * JOINS + ENDS) && b.go("gone");
    }
  }
  get #n() {
    return Math.min(MOST, this.many);
  }
  /** Where its mouth is, as the stand sees it. */
  get #mouth() {
    const m = this.monkey;
    if (!m) return new T.Vector3(0.6, 3, 1.5);
    return m.mouth().multiplyScalar(m.group.scale.x).add(m.group.position);
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const hand = load.hands.Right;
    // It turns to the side with it, so that one sees who throws.
    if (["throw", "throws"].includes(now)) this.faces = SIDE;
    else if (now === "plays") this.faces = SIDE - 0.75;
    const one = this.#one;
    const mouth = this.#mouth;
    one.visible = this.took && now !== "gone";
    const size = (s: number) => one.scale.setScalar(s);
    hand.round = WIDE / 2;
    hand.rod = null;
    if (now === "take") this.looks(this.from);
    if (now === "grabs") {
      const k = this.part(0, REACH);
      const up = this.part(REACH, LIFT);
      hand.much = k;
      load.lean = k * (1 - up);
      load.low = 0.55 * load.lean;
      one.position.copy(arc(this.from, this.mine(HELD), up, 0.1));
      size(this.wide + (WIDE - this.wide) * this.part(REACH * 0.6, LIFT * 0.6));
      hand.round = one.scale.x / 2;
      hand.along = mix([0.1, -0.55, 0.85], [0.25, 0.1, 1], up);
      hand.palm = mix([1, -0.1, -0.1], [0.25, 1, -0.1], up);
      this.looks(up > 0.6 ? mouth : this.from);
    } else if (now === "throw") {
      const sways = b.calm ? 0 : Math.sin(b.t * 2.4) * 0.018;
      one.position.copy(this.mine([HELD[0], HELD[1] + sways, HELD[2]]));
      this.looks(mouth);
    } else if (now === "throws") {
      const back = this.part(0, BACK);
      const up = b.calm ? 1 : Math.min(1, Math.max(0, (b.t - BACK) / (LETS - BACK))) ** 1.5;
      const at = up > 0 ? this.#swing(up) : mix(HELD, DOWN, back);
      hand.along = mix(mix([0.25, 0.1, 1], [0, -1, 0.15], back), [0, 0.75, 0.7], up);
      hand.palm = mix(mix([0.25, 1, -0.1], [0, 0.15, 1], back), [0, 0.7, -0.7], up);
      load.low = 0.35 * back * (1 - up);
      load.twist = -14 * back * (1 - up);
      load.lean = 0.25 * back * (1 - up) - 0.2 * up;
      const off = this.part(LETS, FLIES);
      const flown = b.calm ? 1 : Math.min(1, Math.max(0, (b.t - LETS) / FLIES));
      if (flown > 0) {
        one.position.copy(arc(this.mine(LET), mouth, flown, 0.42));
        one.rotation.set(flown * 5, 0, flown * 2);
        size(WIDE * (1 - 0.18 * flown));
        // The hand stays up for a moment, and comes down.
        hand.at.copy(this.world(this.mine(mix(LET, [-0.3, 1.1, 0.3], off))));
        hand.round = 0.16;
        hand.much = 1 - off;
        load.glad = off;
      } else one.position.copy(this.mine(at));
      this.looks(one.position);
    } else if (now === "plays" || now === "gone") {
      hand.much = 0;
      load.lean = load.twist = load.low = 0;
      if (now === "plays") this.#claps();
      load.glad = 1;
      one.position.copy(mouth);
      size(WIDE * 0.82);
      // First it is the monkey that one looks at, and then one shares it with whoever plays.
      this.looks(now === "plays" && b.t > 2.2 && b.t < PLAYS + 0.3 ? null : mouth);
    }
    if (hand.much > 0 && now !== "plays" && !(now === "throws" && b.t >= LETS))
      hand.at.copy(this.world(one.position));
    this.#juggles(now, mouth);
  }
  /** Once all of them are in the air, whoever plays claps with them. */
  #claps() {
    const { b, load } = this;
    const much = this.part(0.5, 0.35) * (1 - this.part(PLAYS + this.#n * JOINS, 0.4));
    const open = b.calm ? 0.06 : 0.02 + 0.12 * Math.abs(Math.sin(b.t * 5.5));
    for (const [side, e] of [
      ["Left", 1],
      ["Right", -1],
    ] as const) {
      const g = load.hands[side];
      g.much = much;
      g.round = 0.02;
      g.palm = [-e, 0, 0];
      g.along = [-e * 0.1, 0.75, 0.65];
      g.at.copy(this.world(this.mine([e * open, 1.2, 0.3])));
    }
  }
  #swing(k: number): Point {
    // Down beside the body and up in front of it, and not straight through it.
    const mid: Point = [-0.25, 0.86, 0.4];
    return mix(mix(DOWN, mid, k), mix(mid, LET, k), k);
  }
  #juggles(now: string, mouth: T.Vector3) {
    const { b, monkey: m } = this;
    const n = this.#n;
    if (!m) return;
    const hands = { left: new T.Vector3(-0.24, 0.36, 0.4), right: new T.Vector3(0.24, 0.36, 0.4) };
    if (now === "throws" && b.t >= LETS) {
      // It sees it come, and opens its arms.
      const k = this.part(LETS, FLIES);
      m.plays = {
        left: new T.Vector3(-0.3 + 0.1 * k, 0.72, 0.3),
        right: new T.Vector3(0.3 - 0.1 * k, 0.72, 0.3),
        nod: 0.45 - 0.5 * k,
        side: 0,
        tilt: 0,
      };
    } else if (now === "plays") {
      const ends = PLAYS + n * JOINS;
      const round = 0.72 + n * 0.1;
      const beat = (b.t / round) * n * Math.PI * 2;
      const up = Math.sin(beat) * 0.045;
      const goes = b.t < ends;
      m.plays = {
        left: new T.Vector3(hands.left.x, hands.left.y - up, hands.left.z),
        right: new T.Vector3(hands.right.x, hands.right.y + up, hands.right.z),
        nod: goes ? -0.24 : 0.1,
        side: goes ? Math.sin(b.t * 2.3) * 0.1 : 0,
        tilt: goes ? Math.sin(b.t * 2.3) * 0.07 : 0,
      };
    } else m.plays = null;
    let seen = 0;
    if (now === "plays") {
      const s = m.group.scale.x;
      const ends = PLAYS + n * JOINS;
      const round = 0.72 + n * 0.1;
      // The ring is as large as they need it, so that one can count them.
      const wide = 0.3 + 0.045 * n;
      const high = 0.42 + 0.085 * n;
      for (let i = 0; i < n; i++) {
        const comes = this.part(i * JOINS, 0.34);
        const goes = this.part(ends + i * 0.02, 0.3);
        if (comes <= 0 || goes >= 1) continue;
        const p = (((b.t / round - i / n) % 1) + 1) % 1;
        // Most of the time it is in the air, and it goes quickly from one hand to the other.
        const a = p < 0.86 ? (p / 0.86) * Math.PI : Math.PI + ((p - 0.86) / 0.14) * Math.PI;
        const low = a > Math.PI;
        const at = new T.Vector3(
          Math.cos(a) * (0.24 + (low ? 0 : Math.sin(a) * (wide - 0.24 + 0.14))),
          0.5 + (low ? Math.sin(a) * 0.05 : Math.sin(a) * high),
          0.42,
        )
          .multiplyScalar(s)
          .add(m.group.position);
        const from = this.basket.clone();
        from.x += 0.1 * Math.cos(i * 2.4);
        from.z += 0.1 * Math.sin(i * 2.4);
        const to = arc(from, at, comes * (1 - goes), 0.3 * (1 - goes));
        Q.setFromEuler(new T.Euler(b.t * 4 + i, i, b.t * 3));
        this.#ring.set(seen++, M.compose(to, Q, S.setScalar(WIDE)));
      }
    }
    this.#ring.done(seen);
    this.#write(now, mouth);
  }
  /** How many they are, over them. */
  #write(now: string, mouth: T.Vector3) {
    const { b } = this;
    const n = this.#n;
    const on = now === "plays" && n > 0;
    if (on && this.#named !== n) {
      if (this.#name) b.group.remove(this.#name);
      this.#name = this.craft.words(`${n}`, 0.001);
      this.#name.renderOrder = 10;
      this.#named = n;
      b.group.add(this.#name);
    }
    if (!this.#name) return;
    const comes = b.part(n * JOINS + 0.3, 0.35);
    const k = on ? pops(comes) * (1 - b.part(PLAYS + n * JOINS, 0.25)) : 0;
    this.#name.visible = k > 0.01;
    this.#name.position.set(mouth.x, mouth.y + 0.2 + 0.05 * n, mouth.z + 0.1);
    this.#name.scale.setScalar(0.42 * Math.max(0.001, k));
  }
}
