import * as T from "three";
import type { Craft } from "./craft";
import {
  arc,
  Feat,
  FLIES,
  type Friend,
  type Fruit,
  HELD,
  LETS,
  LIFT,
  manyOf,
  OPEN,
  oneOf,
  REACH,
  type Troupe,
} from "./feat";
import { type Point, pops } from "./steps";

// Whoever plays takes a fruit out of the box and throws it to the monkey on its swing. It catches it with its mouth, and
// then it juggles with those that it took: exactly as many as in the task. The one in its mouth isn't one of them.

const JOINS = 0.13;
const PLAYS = 3.6;
const ENDS = 0.5;
const MOST = 9;
/** So much of it is seen in its mouth. */
const IN = 0.6;
/** It is before its face. */
const BEFORE = 0.3;
/** One sees the box and whoever takes one, and then both of them. The monkey is always below the words. */
export const BOX = (upright: boolean, up = 0): [Point, Point, number] =>
  upright ? [[0.75, 2, 8.9], [0, 1.9, 3], 43] : [[1.1, 1.65, 8.6], [0, 2.02 + up, 2.8], 36];
export const BOTH = (upright: boolean, up = 0): [Point, Point, number] =>
  upright ? [[0.3, 1.8, 9.3], [0.12, 2.2, 2.6], 42] : [[0.9, 1.6, 8.8], [0.1, 2.4 + up, 2.4], 36];
/** Half to the street, and half to the monkey. */
export const SIDE = 1.95;
/** Where the one hand is that throws all of them, when the other one holds on. */
const ALONE: Point = [-0.44, 0.3, 0.3];
const M = new T.Matrix4();
const Q = new T.Quaternion();
const S = new T.Vector3();

export class Toss extends Feat {
  readonly feat = "toss";
  readonly spot = [-0.42, 3.9] as const;
  readonly near = new T.Vector3(-0.5, 0.75, 3.3);
  protected readonly next = { take: "grabs", throw: "throws" };
  readonly #friend: Friend;
  /** How wide it is in a hand, and in the air. */
  readonly #wide: number;
  readonly #up: number;
  readonly #painted: ReturnType<typeof oneOf>;
  readonly #one: T.Group;
  readonly #ring: ReturnType<typeof manyOf>;
  #name: T.Mesh | null = null;
  #named = 0;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, friend: Friend, fruit: Fruit) {
    super(craft, calm, troupe);
    this.#friend = friend;
    this.#wide = fruit.wide;
    this.#up = fruit.up ?? 0;
    this.#painted = oneOf(craft, fruit);
    this.#one = this.#painted.group;
    this.#ring = manyOf(craft, fruit, MOST);
    this.b.group.add(this.#one, this.#ring.group);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (now === "take" || now === "grabs") return "take" as const;
    return now === "throw" || now === "throws" ? ("toss" as const) : null;
  }
  override get under() {
    return this.b.now === "throw" ? { at: this.#one.position.clone(), wide: 0.85 } : null;
  }
  shot(upright: boolean): [Point, Point, number] {
    const near = ["take", "grabs"].includes(this.b.now);
    return near ? BOX(upright, this.#up) : BOTH(upright, this.#up);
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
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    // It turns to the side with it, so that one sees who throws.
    if (["throw", "throws"].includes(now)) this.faces = SIDE;
    else if (now === "plays") this.faces = SIDE - 0.75;
    const one = this.#one;
    const mouth = this.#friend.at("mouth");
    const lips = this.#friend.at("lips");
    this.#painted.near.value = 0;
    one.visible = this.took;
    if (now === "take") this.looks(this.from);
    if (now === "grabs") {
      this.takes(one, this.#wide, HELD, OPEN);
      this.looks(b.t > REACH + LIFT * 0.6 ? mouth : this.from);
    } else if (now === "throw") {
      const sways = b.calm ? 0 : Math.sin(b.t * 2.4) * 0.018;
      one.position.copy(this.mine([HELD[0], HELD[1] + sways, HELD[2]]));
      this.has("Right", one.position, 1, this.#wide, OPEN.palm, OPEN.along);
      this.looks(mouth);
    } else if (now === "throws") {
      const flown = this.throws(one, lips, this.#wide, this.#wide * IN);
      this.#painted.near.value = BEFORE * flown ** 4;
      one.rotation.set(0, 0, flown * 5);
    } else if (now === "plays" || now === "gone") {
      load.hands.Right.much = 0;
      this.rests();
      if (now === "plays") this.#claps();
      load.glad = 1;
      one.position.copy(lips);
      this.#painted.near.value = BEFORE;
      one.scale.setScalar(this.#wide * IN);
      // First it is the monkey that one looks at, and then one shares it with whoever plays.
      this.looks(now === "plays" && b.t > 2.2 && b.t < PLAYS + 0.3 ? null : mouth);
    }
    this.#juggles(now, mouth);
  }
  /** Once all of them are in the air, whoever plays claps with them. */
  #claps() {
    const { b } = this;
    const much = this.part(0.5, 0.35) * (1 - this.part(PLAYS + this.#n * JOINS, 0.4));
    const open = b.calm ? 0.06 : 0.02 + 0.12 * Math.abs(Math.sin(b.t * 5.5));
    for (const [side, e] of [
      ["Left", 1],
      ["Right", -1],
    ] as const) {
      this.has(side, this.mine([e * open, 1.2, 0.3]), much, 0.04, [-e, 0, 0], [-e * 0.1, 0.75, 0.65]);
    }
  }
  #juggles(now: string, mouth: T.Vector3) {
    const { b } = this;
    const { monkey: m, basket } = this.#friend;
    const n = this.#n;
    if (!m) return;
    const hands = {
      left: m.hung ? new T.Vector3(...ALONE) : new T.Vector3(-0.24, 0.36, 0.4),
      right: new T.Vector3(0.24, 0.36, 0.4),
    };
    if (now === "throw" || (now === "throws" && b.t < LETS)) {
      // It sees what is about to come, and holds out its hand for it.
      const bobs = b.calm ? 0 : 0.02 * Math.sin(b.t * 4.2);
      m.plays = {
        left: new T.Vector3(-0.36, 0.5 + bobs, 0.3),
        right: new T.Vector3(0.3, 0.5 - bobs, 0.3),
        nod: 0.35,
        side: -0.15,
        tilt: 0.1,
        palms: { left: [0.1, 1, 0.2], right: [-0.1, 1, 0.2] },
        grips: { left: 0.12, right: 0.12 },
      };
    } else if (now === "throws") {
      // It sees it come, and opens its arms.
      const k = this.part(LETS, FLIES);
      m.plays = {
        left: new T.Vector3(-0.3 + 0.1 * k, 0.72, 0.3),
        right: new T.Vector3(0.3 - 0.1 * k, 0.72, 0.3),
        nod: 0.45 - 0.5 * k,
        side: 0,
        tilt: 0,
        face: "open",
      };
    } else if (now === "plays") {
      const ends = PLAYS + n * JOINS;
      const round = 0.72 + n * 0.1;
      const beat = (b.t / round) * n * Math.PI * 2;
      const up = Math.sin(beat) * (m.hung ? 0.085 : 0.06);
      const goes = b.t < ends;
      m.plays = {
        left: new T.Vector3(hands.left.x, hands.left.y - up, hands.left.z),
        right: new T.Vector3(hands.right.x, hands.right.y + up, hands.right.z),
        // It looks up at them, and goes with them.
        nod: goes ? -0.24 + 0.16 * Math.sin(beat - 0.6) : 0.1,
        side: goes ? Math.sin(b.t * 2.3) * 0.28 : 0,
        tilt: goes ? Math.sin(b.t * 2.3) * 0.16 : 0,
        rocks: goes ? 0.12 * Math.sin(b.t * 3.3) : 0,
        face: "open",
        palms: { left: [0.1, 1, 0.1], right: [-0.1, 1, 0.1] },
      };
    } else m.plays = null;
    if (["throw", "throws"].includes(now)) m.sees = this.#one.position.clone();
    let seen = 0;
    if (now === "plays") {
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
        const at = m.out(
          m.hung
            ? // Up on the one side of its one hand, and down on the other.
              new T.Vector3(
                ALONE[0] + Math.sin(p * Math.PI * 2) * wide * 0.72 * Math.sin(p * Math.PI),
                ALONE[1] + 0.13 + Math.sin(p * Math.PI) ** 0.8 * (high + 0.16),
                ALONE[2],
              )
            : new T.Vector3(
                Math.cos(a) * (0.24 + (low ? 0 : Math.sin(a) * (wide - 0.24 + 0.14))),
                0.5 + (low ? Math.sin(a) * 0.05 : Math.sin(a) * high),
                0.42,
              ),
        );
        const from = basket.clone();
        from.x += 0.1 * Math.cos(i * 2.4);
        from.z += 0.1 * Math.sin(i * 2.4);
        const to = arc(from, at, comes * (1 - goes), 0.3 * (1 - goes));
        // It looks at one of them, and goes up and down with that.
        if (i === 0) m.sees = to.clone();
        Q.setFromEuler(new T.Euler(0, 0, b.t * 3 + i));
        this.#ring.set(seen++, M.compose(to, Q, S.setScalar(this.#wide)));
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
