import * as T from "three";
import type { Craft } from "./craft";
import { AWAY_WITH_IT, arc, Feat, type Friend, type Fruit, mix, oneOf, type Troupe } from "./feat";
import { type Point, upto1 } from "./steps";
import { BOTH, SIDE } from "./toss";

// The monkey has more than it can eat: it takes one out of its basket, and waits until somebody is ready. Whoever plays
// holds up both hands and catches it.

const SWINGS = 0.34;
const FLIES = 0.66;
const KEEPS = 2.4;
/** Where both hands catch it, and where one bites into it. */
const CATCH: Point = [0, 1.34, 0.44];
const CHEST: Point = [0, 1.2, 0.34];
const LEAF = ["#ffe9a8", "#ffd35c", "#fff6dc"] as const;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

export class Catch extends Feat {
  readonly feat = "catch";
  readonly spot = [-0.42, 3.9] as const;
  readonly near = new T.Vector3(-0.5, 0.75, 3.3);
  protected override readonly first = "ready";
  protected readonly next = { ready: "flies" };
  readonly #friend: Friend;
  /** How wide it is in a hand, and in the air. */
  readonly #wide: number;
  readonly #up: number;
  readonly #one: T.Group;
  #caught = false;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, friend: Friend, fruit: Fruit) {
    super(craft, calm, troupe);
    this.#friend = friend;
    this.#wide = fruit.wide;
    this.#up = fruit.up ?? 0;
    this.#one = oneOf(craft, fruit).group;
    this.b.group.add(this.#one);
    this.pose(0);
  }
  get does() {
    return ["ready", "flies"].includes(this.b.now) && !this.got ? ("catch" as const) : null;
  }
  /** It comes from the monkey, and not out of the box. */
  override get took() {
    return false;
  }
  override get under() {
    return null;
  }
  shot(upright: boolean) {
    return BOTH(upright, this.#up);
  }
  protected goes() {
    const { b } = this;
    if (b.now === "ready") this.#caught = false;
    else if (b.now === "flies") {
      if (!b.over(SWINGS + FLIES)) return;
      if (!this.#caught) {
        this.#caught = true;
        const { x, y, z } = this.mine(CATCH);
        b.spurt([x, y + 0.08, z], 7, 0.8, 0.011, LEAF);
      }
      this.got = true;
      b.over(SWINGS + FLIES + KEEPS) && b.go("gone");
    }
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const one = this.#one;
    const m = this.#friend.monkey;
    one.visible = now !== "" && now !== "gone";
    if (!m) return;
    if (!now) {
      m.plays = null;
      return;
    }
    if (now === "ready" || now === "flies") this.faces = SIDE;
    const swing = now === "flies" ? this.part(0, SWINGS * 0.55) : 0;
    const lets = now === "flies" ? this.part(SWINGS * 0.55, SWINGS * 0.45) : now === "gone" ? 1 : 0;
    const comes = now === "ready" ? this.part(0.2, 0.55) : 1;
    const bobs = b.calm || now !== "ready" ? 0 : 0.03 * Math.sin(b.t * 5);
    // It reaches into its basket, and holds one up.
    const e = m.hung ? -1 : 1;
    const hand = v(0.34 * e, 0.5, 0.2)
      .lerp(v((m.hung ? 0.36 : 0.24) * e, 0.62 + bobs, 0.42), comes)
      .lerp(v((m.hung ? 0.38 : 0.3) * e, 0.78, 0.12), swing)
      .lerp(v((m.hung ? 0.42 : 0.14) * e, 0.52, 0.5), lets);
    const flown = now === "flies" ? (b.calm ? 1 : upto1((b.t - SWINGS) / FLIES)) : now === "gone" ? 1 : 0;
    m.plays = {
      left: flown > 0.6 ? v(-0.3, 0.72, 0.28) : m.hung ? hand : v(-0.18, 0.3, 0.38),
      right: flown > 0.6 ? v(0.3, 0.72, 0.28) : hand,
      nod: 0.35,
      side: -0.25,
      tilt: 0.08,
      face: now === "ready" ? "smile" : "happy",
      uses: true,
    };
    one.scale.setScalar(this.#wide);
    // It is where its hand really is, and not where that wants to be.
    const from = m.out((m.hung ? m.palm : m.other).add(v(0, 0.08, 0.03)));
    const after = now === "flies" ? b.t - SWINGS - FLIES : 0;
    const bites =
      after > 0 ? this.part(SWINGS + FLIES + 0.5, 0.4) * (1 - this.part(SWINGS + FLIES + 1.3, 0.35)) : 0;
    const gives = after > 0 ? this.part(SWINGS + FLIES, 0.2) : 0;
    const chews = b.calm ? 0 : 0.01 * Math.sin(b.t * 9) * bites;
    const goes = after > 0 ? this.part(SWINGS + FLIES + KEEPS - 0.5, 0.45) : 0;
    const held = mix(mix(CATCH, CHEST, gives), AWAY_WITH_IT, goes);
    const at = this.mine(held).lerp(this.lips(this.#wide * 0.44, chews), bites);
    if (after > 0) this.bite(SWINGS + FLIES + 0.6, SWINGS + FLIES + 1, SWINGS + FLIES + KEEPS - 0.3);
    else load.mouth = -1;
    if (flown < 1) {
      one.position.copy(flown > 0 ? arc(from, this.mine(CATCH), flown, 0.35) : from);
      one.rotation.set(0, 0, flown * -6);
    } else {
      one.position.copy(at);
      one.rotation.set(0, 0, 0);
    }
    if (now === "flies") m.sees = one.position.clone();
    if (now === "gone") return;
    // Both hands are open until it is there, and then they close on it.
    const shut = this.part(SWINGS + FLIES - 0.07, 0.1) * (now === "flies" ? 1 : 0);
    const wide = this.#wide + (1 - shut) * 0.13;
    const there = flown < 1 ? this.mine(CATCH) : at;
    const much = now === "ready" ? this.part(0.35, 0.45) : 1;
    for (const [side, e] of [
      ["Left", 1],
      ["Right", -1],
    ] as const)
      this.has(
        side,
        there,
        e < 0 ? much * (1 - goes) : much,
        wide,
        [-e, 0.35, flown < 1 ? 0.15 : 0],
        [-e * 0.1, 0.55, 0.75],
      );
    load.low = 0.25 * much * (1 - shut);
    load.lean = -0.12 * much * (1 - gives);
    load.glad = shut;
    // Once one has it one shares it with whoever looks.
    if (after > 0.2) this.faces = SIDE - 0.85;
    this.looks(after > 0.2 ? null : flown > 0 ? one.position : this.#friend.at("mouth"));
  }
}
