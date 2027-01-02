import * as T from "three";
import { Circles as Floor, RADIUS } from "../street/circles";
import type { Rings, Spot } from "../town/live";
import { arrange, STANDS, spots } from "./place";
import { type Word, Words } from "./words";

/** As everywhere where one learns by choosing (town/plays/choices.ts). */
const PAINT = { inked: false, line: "#fffaf0", fill: ["#1d6f78"], wear: 0.25 };
/** Seconds: the time between two of them, and one jump. */
const BETWEEN = 0.14;
const JUMP = 0.45;

/** Where the circles of a place are: three for every stage of it. */
export interface Board {
  spots: readonly (Spot & { stage: string; r: number })[];
  /** From the middle one to the right, for whoever looks at what they are about. */
  stands: Readonly<Record<string, { x: number; z: number; right: readonly [x: number, z: number] }>>;
  arrange(tall?: boolean, stage?: string): void;
  /** How high over the ground the words are, in metres: more where it is rough. */
  high?: number;
}
const orchard: Board = { spots, stands: STANDS, arrange: arrange as Board["arrange"] };

/**
 * The circles that one chooses from, as in the other streets, with what each stands for written in it. Only those of the
 * place where one chooses now are there, and they come up with a small jump.
 */
export class Circles implements Rings {
  readonly group = new T.Group();
  readonly #board: Board;
  readonly #floor: Floor;
  readonly #words = new Words();
  /** What is written in each, from right to left. Null: that circle isn't there. */
  #now: readonly (string | null)[] = [];
  #stage = "";
  #inside = -1;
  /** How long those of now are there, in seconds. */
  #time = 0;

  constructor(board = orchard) {
    this.#board = board;
    this.#floor = new Floor(PAINT, "#a06bff", board.spots.length, false);
    this.group.add(this.#floor.group, this.#words.group);
    this.#board.spots.forEach((_, i) => {
      this.#floor.show(i, false, true);
    });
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
  show(stage: string, words: readonly (string | null)[]) {
    if (!this.any) this.#time = 0;
    this.#stage = stage;
    this.#board.arrange(undefined, stage);
    this.#now = words;
    this.#board.spots.forEach((_, i) => {
      this.#floor.show(i, this.has(i));
    });
  }
  /** Is there anything to choose from now? */
  get any() {
    return this.#now.some((w) => w != null);
  }
  /** Is this circle there to be chosen? */
  has(i: number) {
    const s = this.#board.spots[i];
    return !!s && s.stage === this.#stage && this.#now[i % 3] != null;
  }
  wake() {}
  step(dt: number, inside: number, calm: boolean) {
    this.#inside = this.has(inside) ? inside : -1;
    this.#time += dt;
    this.#board.spots.forEach((s, i) => {
      this.#floor.place(i, s.x, s.z);
      const k = calm || !this.has(i) ? 1 : Math.min(1, Math.max(0, (this.#time - (i % 3) * BETWEEN) / JUMP));
      const come = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
      if (s.r < 0) return;
      this.#floor.jump(i, Math.sin(Math.PI * k) * 0.3, (come * s.r) / RADIUS);
      // The light over it is as wide as it is.
      if (k === 1) this.#floor.size(i, s.r / RADIUS);
    });
    this.#floor.step(dt, this.#inside, calm);
  }
  /** The words in them face whoever looks, so they come after the camera. They are in the near half, before the feet. */
  write(eye: T.PerspectiveCamera, high: number) {
    const { spots, stands, high: up = 0.1 } = this.#board;
    const words: Word[] = spots.flatMap((s, i) => {
      const text = this.has(i) ? this.#now[i % 3] : null;
      if (!text) return [];
      const stand = stands[s.stage];
      if (!stand) return [];
      // The words lie a little above the floor, so they are put where whoever looks sees them over their circle.
      const number = /\d/.test(text);
      const { x: ex, y: ey, z: ez } = eye.position;
      const way = Math.max(0.01, Math.hypot(ex - s.x, ez - s.z));
      const k = Math.min(0.5, (up - 0.03) / Math.max(0.1, ey - 0.03)) + ((number ? 0.1 : 0.22) * s.r) / way;
      const at = new T.Vector3(s.x + (ex - s.x) * k, up, s.z + (ez - s.z) * k);
      // From afar all of them are only places, and none of them is read before the others.
      const { x, z } = stand;
      const far = Math.hypot(x - eye.position.x, z - eye.position.z);
      const near = Math.min(1, Math.max(0, (9.8 - far) / 1.5));
      const size = /^\d+$/.test(text) ? 23 : 17;
      return [{ key: "in", text, lies: true, at, size, show: near * this.#floor.seen(i) }];
    });
    this.#words.step(words, eye, high);
  }
  dispose() {
    this.#words.dispose();
    this.#floor.dispose();
  }
}
