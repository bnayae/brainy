import * as T from "three";
import type { Stage } from "../live";
import { unmirrored } from "../reflected";
import { Mark } from "./choices";
import { type Crate, PAPERS } from "./crate";
import { berry, seeded } from "./fruits";
import { Crowd, chance, joined, thing, toned } from "./inked";
import { made, metals } from "./metal";
import { Monkey } from "./monkey";
import { Swing } from "./swing";
import { Van } from "./van";

// The van with the strawberries: on its counter are the baskets, and before it the open box (crate.ts) that they go into. In
// its trays the strawberries grow. A small monkey lives on a swing under its open side.

/** This one is as red as what it sells. */
const RED = "#8c2329";
const TABLE = { y: 0.9, z: 1.2 } as const;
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

/** Three leaves together, with their edges up, as strawberries have them: they grow in the trays behind the baskets. */
const GROWS = { x: [-0.735, 0.03, 0.795], y: 1.17, z: 0.66, half: 0.33 } as const;
const leaves = () => {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 48; i++) {
    const tray = GROWS.x[i % 3] as number;
    const row = Math.floor(i / 3) % 4;
    const at = new T.Matrix4()
      .makeRotationFromEuler(
        new T.Euler(0.15 + 0.5 * (chance(i) - 0.3), chance(i + 5) * 6, 0.5 * (chance(i + 1) - 0.5)),
      )
      .setPosition(
        tray + (chance(i + 2) - 0.5) * 2 * (GROWS.half - 0.06),
        GROWS.y + 0.02 + 0.14 * chance(i + 20) + (1.5 - row) * 0.07,
        GROWS.z + (row - 1.5) * 0.15,
      );
    const size = 0.085 + 0.045 * chance(i + 31);
    for (let k = 0; k < 3; k++)
      parts.push(
        toned(
          new T.SphereGeometry(size, 7, 4)
            .scale(0.78, 0.13, 1)
            .translate(0, 0, size * 0.95)
            .rotateX(-0.35)
            .rotateY((k - 1) * 1.45)
            .applyMatrix4(at),
          ["#4d8f3e", "#63a84a", "#3f7f3a", "#76b653"][(i + k) % 4] as string,
        ),
      );
  }
  // White flowers with a yellow middle: what a strawberry was before.
  for (const [i, x] of [-0.93, -0.6, -0.1, 0.2, 0.68, 0.98].entries()) {
    const at = [x, GROWS.y + 0.2 + 0.05 * chance(i + 70), GROWS.z + 0.12 * (chance(i) - 0.3)] as const;
    for (let k = 0; k < 5; k++)
      parts.push(
        toned(
          new T.SphereGeometry(0.036, 7, 4)
            .scale(1, 1, 0.25)
            .translate(Math.cos((k / 5) * Math.PI * 2) * 0.043, Math.sin((k / 5) * Math.PI * 2) * 0.043, 0)
            .rotateX(-0.7)
            .translate(...at),
          "#fff9ec",
        ),
      );
    parts.push(
      toned(
        new T.SphereGeometry(0.026, 8, 5).scale(1, 1, 0.5).translate(at[0], at[1] + 0.008, at[2] + 0.01),
        "#f2c33c",
      ),
    );
  }
  return joined(parts);
};
/** Those that are ripe hang over the edge of the trays. */
const HANGS = Array.from({ length: 9 }, (_, i) => ({
  x: (GROWS.x[i % 3] as number) + ((Math.floor(i / 3) - 1) * 0.2 + 0.05 * Math.sin(i * 3)),
  y: GROWS.y - 0.07 - 0.05 * chance(i + 61),
  z: GROWS.z + 0.4,
  ripe: chance(i + 12) > 0.22,
}));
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
  readonly #van: Van;
  readonly #swing: Swing;
  readonly #crate: Crate;
  readonly #baskets: T.Group[];
  readonly #berries: Crowd;
  readonly #grown: Crowd;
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
    this.#van = new Van(craft, calm, RED, [{ shape, skin, wide: 0.15 }], { low: true, beside: true });
    this.monkey = new Monkey(craft, calm);
    this.#swing = new Swing(craft, calm, this.#van, this.monkey);
    this.basket = this.#swing.basket;
    const { x, y, z } = this.basket;
    craft.add(thing(craft, leaves(), { line: 0.0008 }));
    this.#baskets = PAPERS.map((hue) =>
      craft.add(thing(craft, basket(hue), { map, both: true, line: 0.0011 }), 0, TABLE.y, TABLE.z + NEARER),
    );
    for (const b of this.#baskets) b.scale.setScalar(BIG);
    const grown = new Crowd(craft, shape, HANGS.length + KEPT, skin);
    HANGS.forEach((h, i) => {
      M.makeRotationFromEuler(E.set(0.25, i * 1.7, 0.12 * Math.sin(i * 5)));
      grown.set(i, M.scale(S.setScalar(h.ripe ? 0.14 : 0.1)).setPosition(h.x, h.y, h.z));
      // Some of them aren't ripe yet.
      grown.tint(i, new T.Color(h.ripe ? "#ffffff" : "#c6e08a"));
    });
    for (let i = 0; i < KEPT; i++) {
      const a = i * 2.4;
      const r = i ? 0.11 : 0;
      M.makeRotationFromEuler(E.set(0.9 * chance(i), a, 0.8 * chance(i + 4)));
      grown.set(
        HANGS.length + i,
        M.scale(S.setScalar(0.15)).setPosition(x + Math.cos(a) * r, y + (i ? 0 : 0.05), z + Math.sin(a) * r),
      );
      grown.tint(HANGS.length + i, new T.Color("#ffffff"));
    }
    grown.done(HANGS.length + KEPT);
    craft.group.add(grown.group);
    this.#grown = grown;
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
    // As long as it is shut nothing stands on the counter, because there is none.
    const open = this.#van.open > 0.8;
    this.#baskets.forEach((g, i) => {
      g.visible = open && i < this.#crate.baskets.length;
    });
    this.#grown.group.visible = this.#berries.group.visible = open;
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
