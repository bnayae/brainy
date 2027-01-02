import * as T from "three";
import type { Stage } from "../live";
import { unmirrored } from "../reflected";
import { Mark } from "./choices";
import { type Crate, PAPERS } from "./crate";
import { berry, seeded } from "./fruits";
import { Hangs } from "./hangs";
import { Crowd, chance, joined, thing, toned } from "./inked";
import { made, metals } from "./metal";
import { Monkey } from "./monkey";
import { Puppet } from "./puppet";
import { Stall } from "./stall";

// The van with the strawberries: on its counter are the baskets, and before it the open box (crate.ts) that they go into. In
// its trays the strawberries grow. A small monkey hangs from its open side.

/** The counter of the painting. */
const TABLE = { y: 0.995, z: 1.02 } as const;
/** How large the baskets are, next to how they were made. */
const BIG = 0.82;
const WIDE = 0.172;
const MOST = 60;
/** How a basket is filled, from the lowest layer up: how many, and how far out. */
const LAYERS = [
  [15, 0.287],
  [12, 0.246],
  [9, 0.197],
  [7, 0.14],
] as const;
/** Two baskets or three, from left to right. */
const SPOTS: Readonly<Record<number, readonly number[]>> = { 2: [-0.62, 0.68], 3: [-0.84, 0.03, 0.9] };
/** Its number is written so high over the table. */
const OVER = 0.74;
const RIM = 0.22;
const NEARER = 0.1;

export interface BerryLook {
  /** So many strawberries are in each basket, as long as none has left. */
  parts: readonly number[];
}

/** A basket of thin wood with a band in the colour that its strawberries keep in the box. */
const basket = (hue: string) =>
  joined([
    made("wood", new T.CylinderGeometry(0.47, 0.37, 0.3, 24, 1, true), [0, 0.15, 0], [0, 0, 0], "#ffd9a0"),
    toned(
      new T.CylinderGeometry(0.452, 0.428, 0.1, 24, 1, true).translate(0, 0.16, 0).scale(1.035, 1, 1.035),
      hue,
    ),
    made("wood", new T.CylinderGeometry(0.43, 0.37, 0.02, 24), [0, 0.17, 0], [0, 0, 0], "#8a6242"),
    ...[0.02, 0.29].map((y, i) =>
      made(
        "wood",
        new T.TorusGeometry(0.375 + i * 0.097, 0.02 + i * 0.012, 6, 28),
        [0, y, 0],
        [Math.PI / 2, 0, 0],
        i ? hue : "#f3cd93",
      ),
    ),
  ]);
const M = new T.Matrix4();
const E = new T.Euler();
const S = new T.Vector3();
/** So many lie in the small basket. */
const KEPT = 7;

export class BerryVan {
  readonly monkey: Monkey;
  /** Where what it took lies. */
  readonly basket: T.Vector3;
  readonly #van: Stall;
  readonly #swing: Hangs;
  readonly #crate: Crate;
  readonly #baskets: T.Group[];
  readonly #berries: Crowd;
  /** What is in the basket of the monkey, and the one that it has in its hand. */
  readonly #kept: Crowd;
  /** How many are in each basket, and what stands between them. */
  readonly #many: Mark[];
  readonly #and: Mark[];
  #parts: readonly number[] = [];
  #key = "";
  #there = 0;

  constructor(crate: Crate, stage: Stage) {
    const { calm } = stage;
    this.#crate = crate;
    const { craft } = crate;
    const map = metals(craft);
    const skin = { shine: 0.8, map: seeded(craft), line: 0.0011 };
    const shape = berry();
    this.#van = new Stall(craft, calm, "berries");
    this.monkey = new Monkey(craft, calm, new Puppet(craft, false));
    this.#swing = new Hangs(craft, calm, this.monkey);
    this.basket = this.#swing.basket;
    const { x, y, z } = this.basket;
    this.#baskets = PAPERS.map((hue) =>
      craft.add(thing(craft, basket(hue), { map, both: true, line: 0.0011 }), 0, TABLE.y, TABLE.z + NEARER),
    );
    for (const b of this.#baskets) b.scale.setScalar(BIG);
    const kept = new Crowd(craft, shape, KEPT + 1, skin);
    this.#kept = kept;
    for (let i = 0; i < KEPT; i++) {
      const a = i * 2.4;
      const r = i ? 0.11 : 0;
      M.makeRotationFromEuler(E.set(0.9 * chance(i), a, 0.8 * chance(i + 4)));
      kept.set(
        i,
        M.scale(S.setScalar(0.15)).setPosition(x + Math.cos(a) * r, y + (i ? 0 : 0.05), z + Math.sin(a) * r),
      );
    }
    kept.done(KEPT);
    craft.group.add(kept.group);
    this.#berries = new Crowd(craft, shape, MOST, skin);
    craft.group.add(this.#berries.group);
    this.#many = PAPERS.map(() => new Mark("", [0, 0, 0], 0.62));
    this.#and = [0, 1].map(() => new Mark("+", [0, 0, 0], 0.56));
    for (const { mesh } of [...this.#many, ...this.#and]) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(unmirrored(mesh));
      stage.scene.glows.push(mesh);
    }
  }
  show({ parts }: BerryLook) {
    this.#parts = parts;
    const spots = SPOTS[parts.length] ?? [];
    this.#baskets.forEach((g, i) => {
      g.position.x = spots[i] ?? 0;
    });
    this.#many.forEach((m, i) => void m.write(`${parts[i] ?? ""}`));
    this.#crate.baskets = spots.map((x) => new T.Vector3(x, TABLE.y + RIM + 0.1, TABLE.z + NEARER));
  }
  /** `on`: somebody is here. */
  step(
    dt: number,
    cam: T.PerspectiveCamera,
    on: boolean,
    me: readonly [x: number, z: number] | null,
    near: readonly [x: number, z: number] | null = me,
  ) {
    this.#van.step(dt, near);
    this.#baskets.forEach((g, i) => {
      g.visible = i < this.#crate.baskets.length;
    });
    this.#fill();
    this.#there += ((on && !this.#crate.plays ? 1 : 0) - this.#there) * (1 - Math.exp(-dt * (on ? 4 : 8)));
    const { baskets, craft } = this.#crate;
    const at = (x: number) => craft.out([x, TABLE.y + OVER, TABLE.z + NEARER]);
    this.#many.forEach((m, i) => {
      const b = baskets[i];
      if (b) m.move(at(b.x));
      m.step(b ? this.#there : 0, cam);
    });
    this.#and.forEach((m, i) => {
      const [a, b] = [baskets[i], baskets[i + 1]];
      if (a && b) m.move(at((a.x + b.x) / 2));
      m.step(a && b ? this.#there : 0, cam);
    });
    this.monkey.do(this.#crate.hand.mood ?? "sits");
    this.#swing.step(dt, !!this.monkey.plays || !!this.#crate.hand.mood);
    this.monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - this.monkey.group.position.x) / 3)) : 0);
    this.#holds();
  }
  /** As long as it has nothing else to do a strawberry lies in its open hand. */
  #holds() {
    const { idle, palm, group } = this.monkey;
    if (!idle) {
      this.#kept.done(KEPT);
      return;
    }
    const at = palm.multiplyScalar(group.scale.x).applyQuaternion(group.quaternion).add(group.position);
    M.makeRotationFromEuler(E.set(0.2, 0.4, 0.25));
    this.#kept.set(KEPT, M.scale(S.setScalar(0.2)).setPosition(at.x, at.y + 0.07, at.z + 0.06));
    this.#kept.done(KEPT + 1);
  }
  dispose() {
    for (const m of [...this.#many, ...this.#and]) m.dispose();
  }
  /** What hasn't left lies in the baskets. The topmost ones go first. */
  #fill() {
    const { gone, baskets } = this.#crate;
    const key = `${this.#parts}|${gone}`;
    if (key === this.#key) return;
    this.#key = key;
    let n = 0;
    baskets.forEach((b, of) => {
      const left = (this.#parts[of] ?? 0) - (gone[of] ?? 0);
      let [layer, from] = [0, 0];
      for (let i = 0; i < left && n < MOST; i++) {
        const [many, wide] = LAYERS[layer] ?? [7, 0.14];
        // A few lie in the middle, and not along the edge.
        const all = Math.min(many, left - from);
        const k = i - from;
        const r = wide * Math.sqrt((k + 0.5) / all) * Math.min(1, 0.35 + all / 12);
        const a = k * 2.4 + layer + of;
        const seed = i + of * 50;
        M.makeRotationFromEuler(
          E.set(1.3 + 0.9 * chance(seed), 0.7 * (chance(seed + 7) - 0.5), 6 * chance(seed + 3)),
        );
        this.#berries.set(
          n++,
          M.scale(S.setScalar(WIDE)).setPosition(
            b.x + Math.cos(a) * r,
            TABLE.y + RIM + layer * 0.096 + 0.02 * chance(seed + 1),
            b.z + Math.sin(a) * r,
          ),
        );
        if (k + 1 >= many) {
          layer++;
          from = i + 1;
        }
      }
    });
    this.#berries.done(n);
  }
}
