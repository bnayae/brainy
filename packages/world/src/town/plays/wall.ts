import type * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, type Frame, hueOf } from "./craft";
import { GROUNDS } from "./grounds";

/** So many equal parts of the whole, lying one beside the other from the left. */
export interface Row {
  n: number;
  of: number;
}
/** How long the whole is, where the two ledges are, and how high a brick is. */
const LONG = 4.3;
const UPPER = 2.3;
const LOWER = 3.75;
const LEDGE = 0.3;
const HIGH = 0.5;
const DEEP = 0.92;
const mid = (i: number, of: number) => -LONG / 2 + ((i + 0.5) * LONG) / of;

/** Two ledges before the painted wall. On the upper one lies what is given, and on the lower one what becomes of it. */
export class WallBench {
  readonly craft: Craft;
  readonly #slots;
  readonly #over;
  readonly #called;
  #given: T.Mesh[] = [];
  #made: T.Mesh[] = [];
  #beam: T.Group | null = null;
  #was = "";

  constructor(stage: Stage) {
    this.craft = new Craft(stage, ...GROUNDS.wall);
    for (const z of [UPPER, LOWER]) {
      this.craft.add(
        this.craft.brick({ wide: LONG + 0.4, high: LEDGE, deep: 1.12, color: "#d8d0c4", seed: z * 10 }),
        0,
        0,
        z,
      );
      this.craft.solid(0, z, LONG + 0.4, 1.12);
    }
    this.#slots = this.craft.dashes("#ffffff");
    this.#over = this.craft.dashes("#fff3c8");
    this.#called = this.craft.dashes("#ffb13c", 0.07);
  }
  #row({ n, of }: Row, z: number, from = 0): { o: T.Mesh; at: [number, number, number] }[] {
    return Array.from({ length: n }, (_, i) => {
      const o = this.craft.brick({
        wide: LONG / of - 0.03,
        high: HIGH,
        deep: DEEP,
        color: hueOf(of),
        top: `1/${of}`,
        seed: of + (i % 3),
      });
      this.craft.group.add(o);
      return { o, at: [mid(from + i, of), LEDGE, z] };
    });
  }
  #clear(all: T.Mesh[]) {
    for (const o of all) this.craft.group.remove(o);
  }
  /**
   * `given` lies above. `slots`: into so many parts the lower ledge is marked. `made` and `left` are what one did, and come
   * down from above. `wrong`: the marks are seen through it. `right`: a line shows that both are as long.
   */
  show({
    given,
    slots,
    made,
    left,
    wrong = false,
    right = false,
  }: {
    given: Row;
    slots: number;
    made: Row | null;
    left?: Row;
    wrong?: boolean;
    right?: boolean;
  }) {
    const key = JSON.stringify([given, slots, made, left]);
    if (key !== this.#was) {
      const [before] = this.#was ? JSON.parse(this.#was) : [null];
      if (JSON.stringify(before) !== JSON.stringify(given)) {
        this.#clear(this.#given);
        this.#given = this.#row(given, UPPER).map(({ o, at }, i) => {
          this.craft.send(o, at, { from: at, born: 0, after: i * 0.05, long: 0.3 });
          return o;
        });
      }
      this.#was = key;
      this.#clear(this.#made);
      const rows = made ? this.#row(made, LOWER) : [];
      if (made && left?.n) rows.push(...this.#row(left, LOWER, (made.n * left.of) / made.of));
      this.#made = rows.map(({ o, at }, i) => {
        // They break off what lies above, and come down one after the other.
        this.craft.send(o, at, {
          from: [at[0], LEDGE + HIGH, UPPER],
          born: 0.9,
          after: i * 0.09,
          long: 0.42,
          high: 0.5,
        });
        return o;
      });
      if (this.#beam) this.craft.group.remove(this.#beam);
      this.#beam = null;
    }
    const frames = (y: number, from: number, to: number): Frame[] =>
      Array.from({ length: to - from }, (_, i) => [
        mid(from + i, slots),
        LOWER,
        LONG / slots - 0.07,
        DEEP - 0.04,
        y,
      ]);
    const full = made ? made.n / made.of + (left ? left.n / left.of : 0) : 0;
    const first = Math.min(slots, Math.ceil(full * slots - 1e-6));
    this.#slots.show(frames(LEDGE + 0.03, first, slots));
    this.#over.show(wrong ? frames(LEDGE + HIGH + 0.03, 0, Math.round((given.n / given.of) * slots)) : []);
    if (right && !this.#beam) {
      const x = -LONG / 2 + (LONG * given.n) / given.of;
      this.#beam = this.craft.beam(
        [
          [x, LEDGE + 0.35, UPPER + 0.5],
          [x, LEDGE + 0.35, LOWER + 0.56],
        ],
        "#ffe08a",
        0.03,
      );
    }
  }
  /** Lights up so many of the marks: as many as are as long as what is given. */
  call(many: number, slots: number) {
    this.#called.show(
      Array.from({ length: many }, (_, i) => [
        mid(i, slots),
        LOWER,
        LONG / slots - 0.1,
        DEEP - 0.08,
        LEDGE + 0.05,
      ]),
    );
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 8.6, 12.9], [0, 0.35, 3.9], 54)
      : this.craft.shot([0, 6, 10.9], [0, 0.4, 3.7], 46);
  }
}
