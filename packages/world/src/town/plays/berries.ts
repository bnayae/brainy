import * as T from "three";
import type { Stage } from "../live";
import { Mark } from "./choices";
import { type Crate, PAPERS } from "./crate";
import { berry, hose, seeded } from "./fruits";
import { Crowd, chance, joined, thing, toned } from "./inked";
import { made, metals } from "./metal";
import { Monkey } from "./monkey";

// The stand with the strawberries: a table under a wooden frame, and along the edge of the frame a trough in which they grow
// and hang down. On the table are the baskets, and before it the open box (crate.ts) that they go into. A small monkey sits
// on the trough.

type At = readonly [x: number, y: number, z: number];
const TABLE = { y: 1.1, z: 0.62, half: 1.62, deep: 0.56 } as const;
/** The trough: its upper edge, and how wide it is. */
const TROUGH = { y: 2.76, z: 1.22, half: 1.85 } as const;
const BACK = { y: 3.04, z: -0.5 } as const;
const SEAT = [0.62, TROUGH.y + 0.03, TROUGH.z - 0.02] as const;
/** What the monkey keeps lies there. */
const BASKET = [1.3, TROUGH.y + 0.02, TROUGH.z - 0.08] as const;
const SIZE = 1.02;
const WIDE = 0.205;
const MOST = 60;
/** How a basket is filled, from the lowest layer up: how many, and how far out. */
const LAYERS = [
  [15, 0.35],
  [12, 0.3],
  [9, 0.24],
  [7, 0.17],
] as const;
/** Two baskets or three, from left to right. */
const SPOTS: Readonly<Record<number, readonly number[]>> = { 2: [-0.86, 0.86], 3: [-1.12, 0, 1.12] };
/** Its number is written so high over the table. */
const OVER = 0.9;
const RIM = 0.27;
const NEARER = 0.1;

export interface BerryLook {
  /** So many strawberries are in each basket, as long as none has left. */
  parts: readonly number[];
}

const frame = () => {
  const { y, z, half, deep } = TABLE;
  const box = (w: number, h: number, d: number, at: At, turn: At = [0, 0, 0], tone = "#d2a07c") =>
    made("wood", new T.BoxGeometry(w, h, d), at, turn, tone);
  const post = "#8f9a78";
  return joined([
    box(half * 2, 0.07, deep * 2, [0, y - 0.035, z], [0, 0, 0], "#f0cfa6"),
    // Boards before the table, painted in the green of leaves, and worn.
    ...Array.from({ length: 9 }, (_, i) =>
      box(
        (half * 2) / 9 - 0.018,
        0.62,
        0.04,
        [-half + ((i + 0.5) * half * 2) / 9, y - 0.4, z + deep - 0.05],
        [0, 0, 0],
        i % 2 ? "#7fae86" : "#8dbb92",
      ),
    ),
    ...[-1, 1].flatMap((e) => [
      box(0.08, y, 0.08, [e * (half - 0.06), y / 2, z - deep + 0.06]),
      box(0.085, TROUGH.y, 0.085, [e * (TROUGH.half - 0.08), TROUGH.y / 2, TROUGH.z - 0.1], [0, 0, 0], post),
      box(0.085, BACK.y, 0.085, [e * (TROUGH.half - 0.08), BACK.y / 2, BACK.z], [0, 0, 0], post),
      box(0.07, 0.09, 1.95, [e * (TROUGH.half - 0.08), 2.84, 0.34], [0.155, 0, 0], post),
    ]),
    // Laths from side to side, and one sees the sky between them.
    ...Array.from({ length: 5 }, (_, i) =>
      box(
        TROUGH.half * 2 + 0.16,
        0.035,
        0.09,
        [0, 3.16 - i * 0.063, BACK.z + 0.03 + i * 0.36],
        [0.155, 0, 0],
        "#a3ad8c",
      ),
    ),
    // The trough.
    box(TROUGH.half * 2, 0.24, 0.035, [0, TROUGH.y - 0.12, TROUGH.z + 0.13], [-0.12, 0, 0], "#c08a63"),
    box(TROUGH.half * 2, 0.24, 0.035, [0, TROUGH.y - 0.12, TROUGH.z - 0.15], [0.12, 0, 0], "#a5745a"),
    box(TROUGH.half * 2, 0.03, 0.26, [0, TROUGH.y - 0.23, TROUGH.z - 0.01], [0, 0, 0], "#a5745a"),
    ...[-1, 1].map((e) =>
      box(0.035, 0.25, 0.3, [e * TROUGH.half, TROUGH.y - 0.12, TROUGH.z - 0.01], [0, 0, 0], "#b07d58"),
    ),
    ...[-1, 0, 1].map((e) =>
      made(
        "brass",
        new T.BoxGeometry(0.05, 0.27, 0.012),
        [e * 1.2, TROUGH.y - 0.12, TROUGH.z + 0.155],
        [-0.12, 0, 0],
      ),
    ),
  ]);
};
/** Not where the monkey sits, and where its basket is. */
const free = (x: number) => x < 0.28 || x > 1.62;
/** Three leaves together, with their edges up, as strawberries have them. */
const leaves = () => {
  const parts: T.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const x = -TROUGH.half + 0.06 + ((i + chance(i)) / 46) * (TROUGH.half * 2 - 0.12);
    if (!free(x) && chance(i + 9) < 0.75) continue;
    const near = i % 3 ? 1 : -0.4;
    const high = free(x) ? 0.05 + 0.17 * chance(i + 20) : 0.02;
    const at = new T.Matrix4()
      .makeRotationFromEuler(
        new T.Euler(0.5 * near + 0.3 * chance(i + 2), chance(i + 5) * 6, 0.3 * chance(i)),
      )
      .setPosition(x, TROUGH.y + high, TROUGH.z + 0.11 * near + 0.05 * chance(i + 4));
    const size = 0.1 + 0.05 * chance(i + 31);
    for (let k = 0; k < 3; k++)
      parts.push(
        toned(
          new T.SphereGeometry(size, 7, 4)
            .scale(0.78, 0.13, 1)
            .translate(0, 0, size * 0.95)
            .rotateX(-0.3)
            .rotateY((k - 1) * 1.45)
            .applyMatrix4(at),
          ["#4d8f3e", "#63a84a", "#3f7f3a", "#76b653"][(i + k) % 4] as string,
        ),
      );
  }
  return joined(parts);
};
/** Where those that grow hang down over the edge. */
const HANGS = Array.from({ length: 11 }, (_, i) => {
  const x = -TROUGH.half + 0.18 + i * 0.335 + 0.07 * Math.sin(i * 3);
  const long = 0.16 + 0.24 * chance(i + 61);
  return {
    x,
    y: TROUGH.y - long - 0.04,
    z: TROUGH.z + 0.24 + 0.03 * chance(i + 3),
    ripe: chance(i + 12) > 0.22,
  };
});
const stems = () =>
  joined([
    ...HANGS.map(({ x, y, z }) =>
      hose(
        [
          [x - 0.03, TROUGH.y - 0.02, TROUGH.z + 0.04],
          [x - 0.01, TROUGH.y + 0.05, TROUGH.z + 0.16],
          [x, y + 0.1, z],
        ],
        0.009,
        "#7cab52",
        8,
      ),
    ),
    // White flowers with a yellow middle: what a strawberry was before.
    ...[-1.62, -1.12, -0.52, -0.1, 1.72].flatMap((x, i) => {
      const at = [x, TROUGH.y + 0.1 + 0.07 * chance(i + 70), TROUGH.z + 0.24] as const;
      return [
        ...Array.from({ length: 5 }, (_, k) =>
          toned(
            new T.SphereGeometry(0.042, 7, 4)
              .scale(1, 1, 0.25)
              .translate(Math.cos((k / 5) * Math.PI * 2) * 0.05, Math.sin((k / 5) * Math.PI * 2) * 0.05, 0)
              .rotateX(-0.35)
              .translate(...at),
            "#fff9ec",
          ),
        ),
        toned(
          new T.SphereGeometry(0.03, 8, 5).scale(1, 1, 0.5).translate(at[0], at[1], at[2] + 0.012),
          "#f2c33c",
        ),
      ];
    }),
  ]);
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
const small = () =>
  joined([
    made("wood", new T.CylinderGeometry(0.25, 0.19, 0.2, 20, 1, true), [0, 0.1, 0], [0, 0, 0], "#ffd9a0"),
    made("wood", new T.TorusGeometry(0.25, 0.018, 6, 24), [0, 0.2, 0], [Math.PI / 2, 0, 0], "#f3cd93"),
    made("wood", new T.CylinderGeometry(0.22, 0.2, 0.02, 18), [0, 0.1, 0], [0, 0, 0], "#8a6242"),
  ]);

const M = new T.Matrix4();
const E = new T.Euler();
const S = new T.Vector3();
/** So many lie in the small basket. */
const KEPT = 7;

export class BerryStand {
  readonly monkey: Monkey;
  /** Where what it took lies. */
  readonly basket = new T.Vector3(BASKET[0], BASKET[1] + 0.2, BASKET[2]);
  readonly #crate: Crate;
  readonly #baskets: T.Group[];
  readonly #berries: Crowd;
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
    craft.add(thing(craft, frame(), { map, line: 0.0013 }));
    craft.add(thing(craft, leaves(), { line: 0.0008 }));
    craft.add(thing(craft, stems(), { line: 0.0008 }));
    craft.add(thing(craft, small(), { map, both: true, line: 0.0011 }), ...BASKET);
    this.#baskets = PAPERS.map((hue) =>
      craft.add(thing(craft, basket(hue), { map, both: true, line: 0.0011 }), 0, TABLE.y, TABLE.z + NEARER),
    );
    const skin = { shine: 0.8, map: seeded(craft), line: 0.0011 };
    const grown = new Crowd(craft, berry(), HANGS.length + KEPT, skin);
    HANGS.forEach(({ x, y, z, ripe }, i) => {
      const s = ripe ? 0.17 : 0.11;
      M.makeRotationFromEuler(E.set(0.1, i * 1.7, 0.12 * Math.sin(i * 5)));
      grown.set(i, M.scale(S.setScalar(s)).setPosition(x, y, z));
      // Some of them aren't ripe yet.
      grown.tint(i, new T.Color(ripe ? "#ffffff" : "#c6e08a"));
    });
    for (let i = 0; i < KEPT; i++) {
      const a = i * 2.4;
      const r = i ? 0.13 : 0;
      M.makeRotationFromEuler(E.set(0.9 * chance(i), a, 0.8 * chance(i + 4)));
      grown.set(
        HANGS.length + i,
        M.scale(S.setScalar(0.17)).setPosition(
          BASKET[0] + Math.cos(a) * r,
          BASKET[1] + 0.2 + (i ? 0 : 0.06),
          BASKET[2] + Math.sin(a) * r,
        ),
      );
      grown.tint(HANGS.length + i, new T.Color("#ffffff"));
    }
    grown.done(HANGS.length + KEPT);
    craft.group.add(grown.group);
    this.#berries = new Crowd(craft, berry(), MOST, skin);
    craft.group.add(this.#berries.group);
    this.monkey = new Monkey(craft, calm);
    this.monkey.group.scale.setScalar(SIZE);
    craft.add(this.monkey.group, ...SEAT);
    craft.solid(0, 0.4, 3.7, 1.9);
    this.#many = PAPERS.map(() => new Mark("", [0, 0, 0], 0.62));
    this.#and = [0, 1].map(() => new Mark("+", [0, 0, 0], 0.56));
    for (const { mesh } of [...this.#many, ...this.#and]) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
  }
  show({ parts }: BerryLook) {
    this.#parts = parts;
    const spots = SPOTS[parts.length] ?? [];
    this.#baskets.forEach((g, i) => {
      g.visible = i < spots.length;
      g.position.x = spots[i] ?? 0;
    });
    this.#many.forEach((m, i) => void m.write(`${parts[i] ?? ""}`));
    this.#crate.baskets = spots.map((x) => new T.Vector3(x, TABLE.y + RIM + 0.1, TABLE.z + NEARER));
  }
  /** `on`: somebody is here. */
  step(dt: number, cam: T.PerspectiveCamera, on: boolean, me: readonly [x: number, z: number] | null) {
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
    this.monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - SEAT[0]) / 3)) : 0);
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
        const [many, wide] = LAYERS[layer] ?? [7, 0.17];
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
            TABLE.y + RIM + layer * 0.115 + 0.02 * chance(seed + 1),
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
