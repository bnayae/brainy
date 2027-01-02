import * as T from "three";
import { Carry, type Load, newLoad } from "../../characters/carry";
import type { Doer, Doing } from "../../characters/strike";
import { Bench, type ByHand, type Does, type Lies, type Point, upto1 } from "./bench";
import type { Craft } from "./craft";

// What happens once it is solved, in the hands of those who are there: whoever plays takes a fruit out of the box, and a
// small monkey answers. Nothing floats: each thing is held by somebody, flies because it was thrown, or lies somewhere.

/** What a stand asks of whoever plays: what their body does, and to go and stand somewhere. */
export interface Troupe {
  over(make: ((o: Doer) => Doing) | null): void;
  come(x: number, z: number): void;
}
/** So near it is where it should be, and looks where it should. */
const NEAR = 0.5;
const TURNED = 0.5;
/** As much larger than life as whoever plays is. */
const TALL = 1.18;
/** In so many seconds the arms hang again. */
const LETS = 0.45;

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
  protected readonly b: Bench;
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
    this.b = new Bench(craft, [0, 0], calm, true);
    this.#troupe = troupe;
  }
  get waits() {
    return this.b.now in this.next;
  }
  get took() {
    return !["", "take"].includes(this.b.now);
  }
  get over() {
    return this.b.now === "gone";
  }
  abstract get under(): { at: T.Vector3; wide: number } | null;
  abstract shot(upright: boolean): [from: Point, to: Point, fov: number];
  /** One picture of it, as it is now. */
  protected abstract pose(dt: number): void;
  /** From one step to the next, when its time is over. */
  protected abstract goes(): void;

  start(at: T.Vector3, wide: number) {
    this.stop();
    this.from.copy(at);
    this.wide = wide;
    this.b.go("take");
    this.faces = Math.PI;
    this.#troupe.come(...this.craft.spot(...this.spot));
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
    Object.assign(this.load, { lean: 0, low: 0, twist: 0, eyes: null, glad: 0 });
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
    if (!this.#there) this.#troupe.come(...this.craft.spot(...this.spot));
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
    this.faces = null;
    if (this.#lets > LETS) this.#free();
  }
  /** A point as whoever plays sees it (to their left, up, and ahead), as the stand sees it. */
  protected mine(at: Point): T.Vector3 {
    if (this.#carry) return this.craft.group.worldToLocal(this.#carry.out(at));
    const [x, z] = this.#me ?? this.spot;
    const turn = this.faces ?? 0;
    const [c, s] = [Math.cos(turn) * TALL, Math.sin(turn) * TALL];
    return new T.Vector3(x + at[0] * c + at[2] * s, at[1] * TALL, z - at[0] * s + at[2] * c);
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
