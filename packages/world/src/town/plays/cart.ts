import * as T from "three";
import type { Crate } from "./crate";
import { apple, blush } from "./fruits";
import { Crowd, chance, thing, toned } from "./inked";
import { Monkey } from "./monkey";
import { ease, upto1 } from "./steps";
import { Swing } from "./swing";
import { Van } from "./van";

// The van with the apples, and before it the open box (crate.ts) with a cloth over it. A small monkey lives on a swing under
// its open side, and takes some of the apples from under the cloth.

/** This van is as green as the one in the drawing. */
const GREEN = "#2f5f49";
/** How wide an apple is in its trays. */
const WIDE = 0.2;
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

/** Red and white squares, with a hem. */
function squares(craft: Crate["craft"]): T.Texture {
  const W = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = W;
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#f4ead8";
    c.fillRect(0, 0, W, W);
    const n = 8;
    const s = W / n / 2;
    c.fillStyle = "rgb(178 44 50 / 0.55)";
    for (let i = 0; i < n; i++) {
      c.fillRect(i * s * 2, 0, s, W);
      c.fillRect(0, i * s * 2, W, s);
    }
    // The threads of the cloth, and where it is worn.
    for (let i = 0; i < W; i += 3) {
      c.fillStyle = i % 2 ? "rgb(70 20 40 / 0.07)" : "rgb(255 255 255 / 0.1)";
      c.fillRect(0, i, W, 1);
      c.fillRect(i, 0, 1, W);
    }
    c.strokeStyle = "#8e2430";
    c.lineWidth = 9;
    c.strokeRect(2, 2, W - 4, W - 4);
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 4;
  return map;
}
/** A cloth of one by one that hangs from its upper edge, with soft folds over what is under it. */
const draped = () => {
  const g = new T.PlaneGeometry(1, 1, 26, 18).translate(0, -0.5, 0);
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    const edge = Math.min(1, (0.5 - Math.abs(x)) * 9);
    const fold = 0.022 * Math.sin(x * 31 + y * 3) + 0.02 * Math.sin(y * 24 + x * 9);
    // At its sides it falls over the rim.
    at.setZ(i, fold * edge - 0.1 * (1 - edge) ** 2);
  }
  g.computeVertexNormals();
  return toned(g, "#ffffff");
};
const M = new T.Matrix4();
const E = new T.Euler();
const P = new T.Vector3();
const S = new T.Vector3();
const Q = new T.Quaternion();

export class AppleVan {
  readonly #crate: Crate;
  readonly #calm: boolean;
  readonly #monkey: Monkey;
  readonly #van: Van;
  readonly #swing: Swing;
  readonly #cloth = new T.Group();
  readonly #sheet: T.Group;
  readonly #roll: T.Group;
  /** Those that are on their way, and those that lie in the basket. */
  readonly #taken: Crowd;
  #look: CartLook | null = null;
  #time = 0;
  #covers = 0;

  constructor(crate: Crate, calm: boolean) {
    this.#crate = crate;
    this.#calm = calm;
    const { craft } = crate;
    const fruit = { shine: 0.9, map: blush(craft), line: 0.0011 };
    const shape = apple();
    this.#van = new Van(craft, calm, GREEN, [{ shape, skin: fruit, wide: WIDE }], { beside: true });
    this.#taken = new Crowd(craft, shape, MOST, fruit);
    craft.group.add(this.#taken.group);
    this.#monkey = new Monkey(craft, calm);
    this.#swing = new Swing(craft, calm, this.#van, this.#monkey);
    this.basket = this.#swing.basket;
    const cloth = { map: squares(craft), both: true, line: 0 };
    this.#sheet = thing(craft, draped(), cloth);
    this.#roll = thing(craft, toned(new T.CylinderGeometry(1, 1, 1, 14).rotateZ(Math.PI / 2), "#ffffff"), {
      ...cloth,
      line: 0.0012,
    });
    this.#cloth.add(this.#sheet, this.#roll);
    crate.lid.add(this.#cloth);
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
      this.#taken.set(n++, M.compose(P, Q, S.setScalar(size)));
    }
    this.#taken.done(n);
    this.#monkey.do(hand.mood ?? (takes && t > starts - 0.2 && t < this.#ends - 0.2 ? "takes" : "sits"));
    this.#swing.step(dt, !!this.#monkey.plays || !!hand.mood);
    this.#monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - this.#monkey.group.position.x) / 3)) : 0);
  }
  #drape() {
    const { wide, high, over } = this.#crate.size;
    const much = this.#covers;
    this.#cloth.visible = much > 0.01;
    if (!this.#cloth.visible) return;
    const w = wide + 0.3;
    const h = (high + 0.28) * much;
    this.#cloth.position.set(0, high / 2 + 0.16, over + 0.03);
    this.#sheet.scale.set(w, h, 1);
    // What doesn't cover it is rolled up at its lower edge.
    const r = much > 0.985 ? 0 : 0.035 + 0.06 * Math.sqrt(1 - much);
    this.#roll.visible = r > 0;
    this.#roll.scale.set(w + 0.03, Math.max(r, 1e-3), Math.max(r, 1e-3));
    this.#roll.position.set(0, -h, r * 0.7);
  }
}
