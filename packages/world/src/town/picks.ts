import { Group } from "three";
import { type CirclePaint, Circles, RADIUS } from "../street/circles";
import { Board } from "../yard/signs";

/** What one chooses from by walking there: a circle for each, with its drawing in it. */
export interface Offer {
  /** Where they are, from the first one on, and how big they are next to a usual circle. */
  at: readonly (readonly [x: number, z: number])[];
  size: number;
  /** Paints one into a square. */
  draw: readonly ((c: CanvasRenderingContext2D, wide: number) => void)[];
  /** Whoever goes further than this from the middle of them goes away from the question, in metres. */
  reach: number;
  /** Whoever isn't there when the question comes walks here first. */
  start: readonly [x: number, z: number];
}

/** Metres: how wide a drawing is in a usual circle. */
const DRAWING = 1.42;
/** Seconds: when the first one comes up, the time between two of them, one jump, and the rest until they jump again. */
const WAIT = 0.35;
const BETWEEN = 0.17;
const JUMP = 0.5;
const REST = 6;

/** The circles of one question. They come up with a small jump, and again after a while, so that one sees: this is the choice. */
export class Picks {
  readonly group = new Group();
  readonly offer: Offer;
  #circles: Circles;
  #boards: Board[];
  #wrong: boolean[];
  /** The one that was right. The others fade then. */
  #right = -1;
  #time = 0;
  #idle = 0;
  /** The one that the player stands in, or -1. */
  here = -1;

  constructor(offer: Offer, paint: CirclePaint, light: string) {
    this.offer = offer;
    this.#circles = new Circles(paint, light, offer.at.length, false);
    this.#wrong = offer.at.map(() => false);
    this.#boards = offer.draw.map((draw) => {
      const board = new Board(320, 320, 1.6);
      board.draw((c, w) => draw(c, w));
      board.mesh.rotation.x = -Math.PI / 2;
      this.group.add(board.mesh);
      return board;
    });
    offer.at.forEach(([x, z], i) => {
      this.#circles.place(i, x, z);
      this.#circles.size(i, offer.size);
    });
    this.group.add(this.#circles.group);
  }
  /** It was chosen and isn't it, or it is. */
  mark(i: number, right: boolean) {
    if (right) {
      this.#right = i;
      this.offer.at.forEach((_, k) => {
        this.#circles.show(k, k === i);
      });
      return;
    }
    this.#wrong[i] = true;
    this.#circles.shut(i, true);
  }
  /** Which one a point on the ground is in, or -1. `more`: metres around it that count too. */
  at(x: number, z: number, more = 0.15): number {
    return this.offer.at.findIndex(([a, b]) => Math.hypot(x - a, z - b) < RADIUS * this.offer.size + more);
  }
  /** Whether that is too far to still think about it. */
  far(x: number, z: number): boolean {
    const { at, reach } = this.offer;
    const mid = (k: 0 | 1) => at.reduce((sum, p) => sum + p[k], 0) / at.length;
    return Math.hypot(x - mid(0), z - mid(1)) > reach;
  }
  #came = false;
  /** Whether someone who was there went away. Whoever is still on the way there didn't. */
  left(x: number, z: number): boolean {
    const far = this.far(x, z);
    this.#came ||= !far;
    return far && this.#came;
  }
  /** `tilt` is how steeply one looks at the ground: what lies there is seen shorter than it is, and a drawing keeps its shape. */
  step(dt: number, tilt: number, calm: boolean) {
    this.#time += dt;
    this.#idle = this.here >= 0 || this.#right >= 0 ? 0 : this.#idle + dt;
    if (this.#idle > REST + JUMP + BETWEEN * 3) this.#idle = 0;
    const long = Math.min(1.5, 1 / Math.max(0.3, Math.sin(tilt)));
    this.#boards.forEach(({ mesh }, i) => {
      const come = calm ? 1 : Math.min(1, Math.max(0, (this.#time - WAIT - i * BETWEEN) / JUMP));
      const again =
        calm || this.#wrong[i] ? 0 : Math.min(1, Math.max(0, (this.#idle - REST - i * BETWEEN) / JUMP));
      const scale = come <= 0 ? 0 : 1 + 2.7 * (come - 1) ** 3 + 1.7 * (come - 1) ** 2;
      const up = Math.sin(Math.PI * come) * 0.5 + Math.sin(Math.PI * again) * 0.25;
      const [x, z] = this.offer.at[i] ?? [0, 0];
      this.#circles.jump(i, up, scale * this.offer.size);
      mesh.position.set(x, 0.024 + up, z);
      const big = DRAWING * this.offer.size * Math.max(0.001, scale);
      mesh.scale.set(big, big * long, 1);
      mesh.material.opacity = (this.#wrong[i] ? 0.4 : 1) * this.#circles.seen(i);
    });
    this.#circles.step(dt, this.#right >= 0 ? this.#right : this.here, calm);
  }
  dispose() {
    this.#circles.dispose();
    for (const b of this.#boards) b.dispose();
  }
}
