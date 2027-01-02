import * as T from "three";
import { Cloth } from "./board";
import type { Crate } from "./crate";
import { applesOf, type Painted } from "./cutouts";
import { Hangs } from "./hangs";
import { chance } from "./inked";
import { Monkey } from "./monkey";
import { Puppet } from "./puppet";
import { Stall } from "./stall";
import { ease, upto1 } from "./steps";

// The van with the apples, and before it the open box (crate.ts) with a cloth over it. A small monkey lives on a swing under
// its open side, and takes some of the apples from under the cloth.

/** First one sees all of them, then the cloth comes down, and then the monkey begins. */
const SEEN = 1.7;
const COVERS = 0.65;
const AIR = 0.62;
/** Each comes so long after the one before, and all of them together take no longer than that. */
const NEXT = 0.2;
const ALL = 2.1;
/** So many are seen in the basket. */
const HEAP = 9;
/** When one didn't see it, some look out of the basket, and not as many as there are. */
const SOME = 4;
const MOST = 64;
const APPLE = 0.185;

export interface CartLook {
  /** Another name is another box, and it begins again. */
  name: string;
  /** How many the monkey takes while one looks on. Null: it took them before one came. */
  takes: number | null;
  /** How much of the box the cloth covers, from its upper edge down: from 0 to 1. */
  cloth: number;
}

const M = new T.Matrix4();
const E = new T.Euler();
const P = new T.Vector3();
const S = new T.Vector3();
const Q = new T.Quaternion();

export class AppleVan {
  readonly #crate: Crate;
  readonly #calm: boolean;
  readonly #monkey: Monkey;
  readonly #van: Stall;
  readonly #swing: Hangs;
  readonly #cloth: Cloth;
  /** Those that are on their way, and those that lie in the basket. */
  readonly #taken: Painted;
  #look: CartLook | null = null;
  #time = 0;
  #covers = 0;

  constructor(crate: Crate, calm: boolean) {
    this.#crate = crate;
    this.#calm = calm;
    const { craft } = crate;
    this.#van = new Stall(craft, calm, "apples");
    this.#taken = applesOf(craft, MOST);
    craft.group.add(this.#taken.group);
    this.#monkey = new Monkey(craft, calm, new Puppet(craft));
    this.#swing = new Hangs(craft, calm, this.#monkey);
    this.basket = this.#swing.basket;
    this.#cloth = new Cloth(craft);
    crate.lid.add(this.#cloth.mesh);
  }
  show(look: CartLook) {
    if (this.#look?.name !== look.name) {
      this.#time = 0;
      // What was taken before one came isn't seen: the cloth is there from the beginning.
      this.#covers = look.takes === null ? 1 : 0;
    }
    this.#look = look;
  }
  /** Who lives there, and where its basket is. */
  get monkey() {
    return this.#monkey;
  }
  readonly basket: T.Vector3;
  /** The box is covered, and the monkey has all that it wanted. */
  get ready() {
    return this.#calm || this.#time > this.#ends;
  }
  #gap(takes: number) {
    return Math.min(NEXT, ALL / takes);
  }
  get #ends() {
    const takes = this.#look?.takes ?? 0;
    return takes ? SEEN + COVERS + takes * this.#gap(takes) + AIR : 0;
  }
  /** `near`: where whoever plays is, also when they only walk by. */
  step(
    dt: number,
    on: boolean,
    me: readonly [x: number, z: number] | null,
    near: readonly [x: number, z: number] | null = me,
  ) {
    this.#van.step(dt, near);
    const look = this.#look;
    if (!look) return;
    // It begins once somebody is there to see it.
    if (on || this.#time > 0) this.#time += dt;
    const t = this.#calm ? 99 : this.#time;
    const takes = look.takes ?? 0;
    const starts = SEEN + COVERS;
    const goal = takes && t < SEEN ? 0 : look.cloth;
    const by = this.#calm ? 1 : dt / COVERS;
    this.#covers =
      goal > this.#covers ? Math.min(goal, this.#covers + by) : Math.max(goal, this.#covers - by);
    this.#drape();
    const gap = takes ? this.#gap(takes) : 0;
    const crate = this.#crate;
    const { hand } = crate;
    const to = this.basket.clone().setY(this.basket.y - 0.17);
    let n = 0;
    const seen = look.takes === null ? SOME : Math.min(takes, MOST);
    for (let i = 0; i < seen; i++) {
      const k = look.takes === null ? 1 : upto1((t - starts - i * gap) / AIR);
      if (k <= 0) continue;
      const lies = i % HEAP;
      // Only the last ones are seen in the basket.
      if (k >= 1 && i < seen - HEAP) continue;
      const a = (lies / HEAP) * Math.PI * 2 * 2;
      const r = lies ? 0.07 + 0.05 * chance(lies) : 0;
      P.set(
        to.x + Math.cos(a) * r,
        to.y + 0.16 + (lies ? 0.05 * chance(lies + 7) : 0.11),
        to.z + Math.sin(a) * r,
      );
      if (k < 1) {
        // Out from under the upper edge of the cloth.
        const { wide, high, over } = crate.size;
        const from = crate.craft.group.worldToLocal(
          crate.lid.localToWorld(S.set((chance(i + 3) - 0.5) * wide * 0.7, high / 2, over)).clone(),
        );
        const e = ease(k);
        P.lerpVectors(from, P.clone(), e);
        P.y += Math.sin(Math.PI * k) * 0.55;
      }
      const size = APPLE * (0.55 + 0.45 * Math.min(1, k * 5));
      Q.setFromEuler(E.set(i * 1.3 + k * 5, i, k * 3));
      this.#taken.set(n++, M.compose(P, Q, S.setScalar(size)), i);
    }
    this.#taken.done(n);
    this.#monkey.do(hand.mood ?? (takes && t > starts - 0.2 && t < this.#ends - 0.2 ? "takes" : "sits"));
    this.#swing.step(dt, !!this.#monkey.plays || !!hand.mood);
    this.#monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - this.#monkey.group.position.x) / 3)) : 0);
  }
  #drape() {
    const { wide, high, over } = this.#crate.size;
    this.#cloth.mesh.position.set(0, high / 2 + 0.2, over + 0.03);
    this.#cloth.set(wide + 0.36, high + 0.42, this.#covers);
  }
}
