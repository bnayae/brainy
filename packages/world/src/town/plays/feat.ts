import * as T from "three";
import { Carry, type Load, newLoad } from "../../characters/carry";
import type { Doer, Doing } from "../../characters/strike";
import type { Craft } from "./craft";
import type { Painted } from "./cutouts";
import { Crowd, type Paint, thing } from "./inked";
import type { Monkey } from "./monkey";
import { type ByHand, type Does, type Lies, type Point, Steps, upto1 } from "./steps";

// What happens once it is solved, in the hands of those who are there: whoever plays takes a fruit out of the box, and a
// small monkey answers. Nothing floats: each thing is held by somebody, flies because it was thrown, or lies somewhere.

/** Who answers, sitting higher than whoever plays. */
export class Friend {
  monkey: Monkey | null = null;
  /** What it took lies there. */
  readonly basket = new T.Vector3();
  /** Where a part of it is, as the stand sees it. */
  at(part: "mouth" | "hand"): T.Vector3 {
    const { monkey: m } = this;
    if (!m) return new T.Vector3();
    return part === "hand" ? m.hand : m.mouth().multiplyScalar(m.group.scale.x).add(m.group.position);
  }
}
/** What a stand asks of whoever plays: what their body does, and to go and stand somewhere. */
export interface Troupe {
  over(make: ((o: Doer) => Doing) | null): void;
  come(x: number, z: number): void;
}
/** What is taken, thrown and caught at a stand: how it looks, and how wide it is in a hand. */
export interface Fruit {
  shape(round?: number): T.BufferGeometry;
  skin(craft: Craft): Paint;
  /** As it was painted, where there is such a painting: many of them, each in its own place. */
  painted?(craft: Craft, most: number): Painted;
  wide: number;
  /** The monkey sits so much higher there, and where the picture is low one looks up to it. */
  up?: number;
}
/** One of them in a hand, and many of them in the air. */
export function oneOf(craft: Craft, { painted, shape, skin }: Fruit): T.Group {
  if (!painted) return thing(craft, shape(24), skin(craft));
  const one = painted(craft, 1);
  one.set(0, new T.Matrix4(), 2);
  one.done(1);
  return one.group;
}
export const manyOf = (craft: Craft, { painted, shape, skin }: Fruit, most: number) =>
  painted?.(craft, most) ?? new Crowd(craft, shape(), most, skin(craft));
/** So near it is where it should be, and looks where it should. */
const NEAR = 0.5;
const TURNED = 0.5;
/** As much larger than life as whoever plays is. */
const TALL = 1.18;
/** In so many seconds the arms hang again. */
const HANGS = 0.45;
/** So long a hand goes to what lies in the box, and so long it comes back with it. */
export const REACH = 0.42;
export const LIFT = 0.5;
/** The arm swings back, and lets go of what it throws on the way up. Then that flies. */
const BACK = 0.3;
export const LETS = 0.46;
export const FLIES = 0.62;
/** Where something is held that is thrown, as whoever throws it sees it: first, behind, and where the hand lets go. */
export const HELD: Point = [-0.2, 1.16, 0.34];
const DOWN: Point = [-0.27, 0.84, -0.12];
const AWAY: Point = [-0.17, 1.56, 0.46];
/** What is left of a fruit goes down behind whoever ate it, in the left hand, and isn't seen any more. */
export const AWAY_WITH_IT: Point = [0.26, 0.82, -0.16];
/** An open hand under it. */
export const OPEN: { palm: Point; along: Point } = { palm: [0.25, 1, -0.1], along: [0.25, 0.1, 1] };
export abstract class Feat implements ByHand {
  abstract readonly feat: string;
  abstract readonly spot: readonly [x: number, z: number];
  abstract readonly near: T.Vector3;
  abstract readonly does: Does | null;
  /** The steps that wait for a press, and what each of them goes on to. */
  protected abstract readonly next: Readonly<Record<string, string>>;
  many = 0;
  faces: number | null = null;
  got = false;
  protected readonly load: Load = newLoad();
  /** Drops and lights, counted as the stand counts. */
  protected readonly b: Steps;
  protected readonly craft: Craft;
  /** The fruit in the box that it is, and how wide it is there. */
  protected from = new T.Vector3();
  protected wide = 0.3;
  readonly #troupe: Troupe;
  #carry: Carry | null = null;
  #me: readonly [x: number, z: number] | null = null;
  /** A press came before one was there. */
  #wants = false;
  #lets = 0;

  constructor(craft: Craft, calm: boolean, troupe: Troupe) {
    this.craft = craft;
    this.b = new Steps(craft, calm);
    this.#troupe = troupe;
  }
  get waits() {
    return this.b.now in this.next;
  }
  get on() {
    return this.b.now !== "" && !this.over;
  }
  get took() {
    return !["", "take"].includes(this.b.now);
  }
  get over() {
    return this.b.now === "gone";
  }
  /** Where a finger may begin to do it too, and how wide that is. */
  get under(): { at: T.Vector3; wide: number } | null {
    return null;
  }
  abstract shot(upright: boolean): [from: Point, to: Point, fov: number];
  /** What it begins with: a fruit that one takes, unless it needs none. */
  protected readonly first: string = "take";
  /** It went on to this step because of a press. */
  protected began(_step: string) {}
  /** One picture of it, as it is now. */
  protected abstract pose(dt: number): void;
  /** From one step to the next, when its time is over. */
  protected abstract goes(): void;

  start(at: T.Vector3, wide: number) {
    this.stop();
    this.from.copy(at);
    this.wide = wide;
    this.b.go(this.first);
    this.faces = Math.PI;
    this.#comes();
    this.#troupe.over((o) => {
      this.#carry = new Carry(o, this.load);
      return this.#carry;
    });
  }
  stop() {
    this.b.stop();
    this.got = this.#wants = false;
    this.faces = null;
    for (const g of Object.values(this.load.hands)) g.much = 0;
    Object.assign(this.load, { lean: 0, low: 0, twist: 0, eyes: null, glad: 0, mouth: -1 });
    this.#free();
    this.pose(0);
  }
  #free() {
    if (this.#carry) this.#troupe.over(null);
    this.#carry = null;
    this.#lets = 0;
  }
  press() {
    if (!this.waits) return;
    this.#wants = true;
    if (!this.#there) this.#comes();
  }
  #comes() {
    this.#troupe.come(...this.craft.spot(...this.spot));
  }
  get #there() {
    if (!this.#me) return false;
    const [x, z] = this.#me;
    if (Math.hypot(x - this.spot[0], z - this.spot[1]) > NEAR) return false;
    const ahead = this.mine([0, 0, 1]).sub(this.mine([0, 0, 0]));
    const off = Math.atan2(ahead.x, ahead.z) - (this.faces ?? 0);
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < TURNED;
  }
  step(dt: number, _cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    this.#me = me;
    const { b } = this;
    b.step(dt);
    if (!b.now) return;
    if (this.#wants && this.#there) {
      this.#wants = false;
      b.go(this.next[b.now] ?? b.now);
      this.began(b.now);
    }
    this.goes();
    this.pose(dt);
    if (b.now !== "gone" || !this.#carry) return;
    // It is over, and the arms hang again.
    this.#lets += dt;
    const k = Math.exp(-dt * 9);
    for (const g of Object.values(this.load.hands)) g.much *= k;
    this.load.glad *= k;
    this.load.eyes = null;
    this.load.mouth = -1;
    this.faces = null;
    if (this.#lets > HANGS) this.#free();
  }
  /** A point as whoever plays sees it (to their left, up, and ahead), as the stand sees it. */
  protected mine(at: Point): T.Vector3 {
    if (this.#carry) return this.craft.group.worldToLocal(this.#carry.out(at));
    const [x, z] = this.#me ?? this.spot;
    const turn = this.faces ?? 0;
    const [c, s] = [Math.cos(turn) * TALL, Math.sin(turn) * TALL];
    return new T.Vector3(x + at[0] * c + at[2] * s, at[1] * TALL, z - at[0] * s + at[2] * c);
  }
  /** So far before the lips of whoever plays, whoever that is, and so much higher, as the stand sees it. */
  protected lips(ahead: number, up = 0): T.Vector3 {
    const c = this.#carry;
    return c ? this.craft.group.worldToLocal(c.lips(ahead, up)) : this.mine([0, 1.4 + up, 0.2 + ahead]);
  }
  /** The mouth opens for something, closes on it after so long, and chews until `ends`. */
  protected bite(opens: number, shuts: number, ends: number) {
    const open = this.part(opens, 0.24) * (1 - this.part(shuts, 0.1));
    const chews =
      this.b.calm || this.b.t < shuts || this.b.t > ends
        ? 0
        : 0.22 * Math.max(0, Math.sin((this.b.t - shuts) * 13));
    this.load.mouth = this.b.t > ends ? -1 : Math.max(open, chews);
  }
  /** A direction of the stand, as whoever plays sees it. */
  protected way(to: T.Vector3): Point {
    const w = to.clone().applyQuaternion(this.craft.group.quaternion);
    return this.#carry?.way(w) ?? [w.x, w.y, w.z];
  }
  /** And where something of the stand is in the world. */
  protected world(at: T.Vector3): T.Vector3 {
    return this.craft.group.localToWorld(at.clone());
  }
  /** A hand has something: where it is, how wide, and how the hand lies on it. */
  protected has(
    side: "Left" | "Right",
    at: T.Vector3,
    much: number,
    wide: number,
    palm: Point,
    along: Point,
  ) {
    const g = this.load.hands[side];
    g.at.copy(this.world(at));
    Object.assign(g, { much, round: wide / 2, palm, along, rod: null });
  }
  /** The right hand takes one out of the box and brings it up, until it lies there as it should. */
  protected takes(one: T.Object3D, wide: number, to: Point, { palm, along }: { palm: Point; along: Point }) {
    const { load } = this;
    const k = this.part(0, REACH);
    const up = this.part(REACH, LIFT);
    load.lean = k * (1 - up);
    load.low = 0.55 * load.lean;
    one.position.copy(arc(this.from, this.mine(to), up, 0.1));
    one.scale.setScalar(this.wide + (wide - this.wide) * this.part(REACH * 0.6, LIFT * 0.6));
    this.has(
      "Right",
      one.position,
      k,
      one.scale.x,
      mix([1, -0.1, -0.1], palm, up),
      mix([0.1, -0.55, 0.85], along, up),
    );
  }
  /** The right hand swings back with it and throws it to somebody. Gives how far it has flown, from 0 to 1. */
  protected throws(one: T.Object3D, to: T.Vector3, wide: number, then = wide): number {
    const { b, load } = this;
    const back = this.part(0, BACK);
    const up = b.calm ? 1 : upto1((b.t - BACK) / (LETS - BACK)) ** 1.5;
    load.low = 0.35 * back * (1 - up);
    load.twist = -14 * back * (1 - up);
    load.lean = 0.25 * back * (1 - up) - 0.2 * up;
    const palm = mix(mix(OPEN.palm, [0, 0.15, 1], back), [0, 0.7, -0.7], up);
    const along = mix(mix(OPEN.along, [0, -1, 0.15], back), [0, 0.75, 0.7], up);
    const flown = b.calm ? 1 : upto1((b.t - LETS) / FLIES);
    if (flown > 0) {
      const off = this.part(LETS, FLIES);
      const from = this.mine(AWAY);
      one.position.copy(arc(from, to, flown, 0.2 + 0.08 * from.distanceTo(to)));
      one.scale.setScalar(wide + (then - wide) * flown);
      // The hand stays up for a moment, and comes down.
      this.has("Right", this.mine(mix(AWAY, [-0.3, 1.1, 0.3], off)), 1 - off, 0.32, palm, along);
      load.glad = off;
    } else {
      // Down beside the body and up in front of it, and not straight through it.
      const mid: Point = [-0.25, 0.86, 0.4];
      const at = up > 0 ? mix(mix(DOWN, mid, up), mix(mid, AWAY, up), up) : mix(HELD, DOWN, back);
      one.position.copy(this.mine(at));
      this.has("Right", one.position, 1, wide, palm, along);
    }
    this.looks(one.position);
    return flown;
  }
  /** Stands straight again. */
  protected rests() {
    Object.assign(this.load, { lean: 0, low: 0, twist: 0 });
  }
  protected looks(at: T.Vector3 | null) {
    this.load.eyes = at && this.world(at);
  }
  /** How far something is, from 0 to 1, slow at both ends. */
  protected part(after: number, long: number) {
    const k = this.b.calm ? 1 : upto1((this.b.t - after) / long);
    return k * k * (3 - 2 * k);
  }
  /** Which way whoever plays looks now, as an angle of the stand. */
  protected get yaw() {
    const ahead = this.mine([0, 0, 1]).sub(this.mine([0, 0, 0]));
    return Math.atan2(ahead.x, ahead.z);
  }
}
/** From one point to the other, over the third of them. */
export const arc = (a: T.Vector3, b: T.Vector3, k: number, high: number) => {
  const p = a.clone().lerp(b, k);
  p.y += Math.sin(Math.PI * k) * high;
  return p;
};
export const mix = (a: Point, b: Point, k: number): Point => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export const put = (g: T.Object3D, { at, turn }: Lies, size = 1) => {
  g.position.copy(at);
  g.quaternion.copy(turn);
  g.scale.setScalar(size);
};
