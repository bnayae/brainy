import * as T from "three";
import { type Word, Words } from "../physics/words";
import { Circles as Floor, RADIUS } from "../street/circles";
import type { Rings, Spot } from "../town/live";
import { only, sizes, spots } from "./place";

/** As everywhere where one learns by choosing (town/plays/choices.ts). */
const PAINT = { inked: false, line: "#fffaf0", fill: ["#1d6f78"], wear: 0.25 };
const BETWEEN = 0.14;
const JUMP = 0.45;
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The space that is nearest to the middle of some words, or -1. */
function between(text: string) {
  const all = [...text].flatMap((c, i) => (c === " " ? [i] : []));
  const off = (i: number) => Math.abs(i - text.length / 2);
  return all.reduce((a, b) => (a < 0 || off(b) < off(a) ? b : a), -1);
}

/** The circles of a station: where they are, how wide, and which of them one may stand in now. */
export interface Ground {
  spots: readonly Spot[];
  sizes: readonly number[];
  only(now: readonly boolean[]): void;
  /** The words stand below the circles and not in them, as where the circles lie far away and flat. */
  below?(): boolean;
}
/** Three circles to choose from, with what each stands for written in it, and the one before the wheel. */
export class Circles implements Rings {
  readonly group = new T.Group();
  readonly #on: Ground;
  readonly #floor: Floor;
  readonly #words = new Words();
  #now: readonly (string | null)[] = [];
  #wheel = false;
  #inside = -1;
  #time = 0;

  constructor(on: Ground = { spots, sizes, only }) {
    this.#on = on;
    this.#floor = new Floor(PAINT, "#a06bff", on.spots.length, false);
    this.group.add(this.#floor.group, this.#words.group);
    for (const i of on.spots.keys()) this.#floor.show(i, false, true);
  }
  get next() {
    return this.#floor.next;
  }
  set next(i: number) {
    this.#floor.next = i;
  }
  /** The light of whoever plays. */
  light(color: string) {
    this.#floor.paint(color);
  }
  /** What is written in each, from right to left, and whether one may go to the wheel. */
  show(words: readonly (string | null)[], wheel: boolean) {
    if (!this.#now.some(Boolean) && !this.#wheel) this.#time = 0;
    [this.#now, this.#wheel] = [words, wheel];
    this.#on.only([...this.#on.spots.keys()].map((i) => this.has(i)));
    for (const i of this.#on.spots.keys()) this.#floor.show(i, this.has(i));
  }
  has(i: number) {
    return i < 3 ? this.#now[i] != null : i === 3 && this.#wheel;
  }
  wake() {}
  step(dt: number, inside: number, calm: boolean) {
    this.#inside = this.has(inside) ? inside : -1;
    this.#time += dt;
    const { spots, sizes } = this.#on;
    for (const [i, s] of spots.entries()) {
      const r = sizes[i] ?? 0;
      this.#floor.place(i, s.x, s.z);
      const k = calm || !this.has(i) ? 1 : clamp((this.#time - (i % 3) * BETWEEN) / JUMP);
      const come = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
      this.#floor.jump(i, Math.sin(Math.PI * k) * 0.3, (come * r) / RADIUS);
      if (k === 1) this.#floor.size(i, r / RADIUS);
    }
    this.#floor.step(dt, this.#inside, calm);
  }
  /** The words in them face whoever looks. */
  write(eye: T.PerspectiveCamera, high: number) {
    const { spots, sizes, below } = this.#on;
    const words: Word[] = spots.flatMap((s, i) => {
      const text = i < 3 && this.has(i) ? this.#now[i] : null;
      if (!text) return [];
      // Two words that are wider than the circle stand one over the other.
      const lies = !below?.();
      const cut = text.length > 7 ? between(text) : -1;
      const lines = cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
      if (!lies)
        return lines.map((line, k) => {
          // Nearer than its circle, and yet straight under it as one sees it. The lines are as far apart wherever it lies.
          const far = eye.position.z - s.z;
          const z = s.z + (sizes[i] ?? 0) + 0.34 + k * 0.021 * far ** 1.7;
          const x = eye.position.x + (s.x - eye.position.x) * ((eye.position.z - z) / far);
          return { key: "in", text: line, at: new T.Vector3(x, 0, z), size: 16, show: this.#floor.seen(i) };
        });
      return lines.map((line, k) => {
        const down = (k - (lines.length - 1) / 2) * (sizes[i] ?? 0) * 0.95;
        const at = new T.Vector3(s.x, 0.1, s.z - (sizes[i] ?? 0) * 0.38 + down);
        return { key: "in", text: line, lies: true as const, at, size: 16, show: this.#floor.seen(i) };
      });
    });
    this.#words.step(words, eye, high);
  }
  dispose() {
    this.#words.dispose();
    this.#floor.dispose();
  }
}
