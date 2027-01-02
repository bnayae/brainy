import type * as T from "three";
import type { ByHand } from "./steps";

/** When each of them was there last. Stands that are close to each other share it. */
export class Lately {
  readonly #when = new Map<string, number>();
  #n = 0;
  /** The one that was there the longest time ago, or never. So the same one never comes twice in a row. */
  of<H extends ByHand>(all: readonly H[]): H {
    const when = (h: H) => this.#when.get(h.feat) ?? -1;
    const one = all.reduce((a, b) => (when(b) < when(a) ? b : a));
    this.#when.set(one.feat, this.#n++);
    return one;
  }
}
/** Several things that may happen once it is solved, and another one each time. */
export class Medley implements ByHand {
  readonly #all: readonly ByHand[];
  readonly #lately: Lately;
  /** Those that fit a task with this number in it. */
  readonly #fits: (feat: string, many: number) => boolean;
  #now: ByHand;
  #many = 0;
  constructor(
    all: readonly [ByHand, ...ByHand[]],
    lately: Lately,
    fits: (feat: string, many: number) => boolean = () => true,
  ) {
    this.#all = all;
    this.#now = all[0];
    this.#lately = lately;
    this.#fits = fits;
  }
  another() {
    this.#now.stop();
    this.#now = this.#lately.of(this.#all.filter((h) => this.#fits(h.feat, this.#many)));
    this.#now.many = this.#many;
  }
  get many() {
    return this.#many;
  }
  set many(n: number) {
    this.#many = n;
  }
  get feat() {
    return this.#now.feat;
  }
  get faces() {
    return this.#now.faces;
  }
  get near() {
    return this.#now.near;
  }
  get mood() {
    return this.#now.mood ?? null;
  }
  get does() {
    return this.#now.does;
  }
  get waits() {
    return this.#now.waits;
  }
  get got() {
    return this.#now.got;
  }
  get on() {
    return this.#now.on;
  }
  get took() {
    return this.#now.took;
  }
  get over() {
    return this.#now.over;
  }
  get under() {
    return this.#now.under;
  }
  start(at: T.Vector3, wide: number) {
    this.#now.start(at, wide);
  }
  press() {
    this.#now.press();
  }
  stop() {
    this.#now.stop();
  }
  step(dt: number, cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    this.#now.step(dt, cam, me);
  }
  shot(upright: boolean) {
    return this.#now.shot(upright);
  }
}
