import { Group } from "three";
import { type CirclePaint, Circles, RADIUS } from "../street/circles";
import { inside } from "../street/inside";
import { Board } from "../yard/signs";

type Places = readonly (readonly [x: number, z: number])[];
/** What one chooses from by walking there: a circle for each, with its drawing in it. */
export interface Offer {
  /**
   * Where they are, from the first one on, on a wide screen and on a tall one, and how big they are next to a usual
   * circle.
   */
  at: { wide: Places; tall: Places };
  size: number;
  /** Paints one into a square. */
  draw: readonly ((c: CanvasRenderingContext2D, wide: number) => void)[];
  /** Whoever goes further than this from the middle of them goes away from the question, in metres. */
  reach: number;
  /** How high the ground is there, in metres, where it isn't the street itself. */
  floor?: number;
  /** Which way one looks at them: 0 is along the street, and a quarter of a turn is to the left. */
  turn?: number;
  /** When the question comes one walks here first: in the picture, and in none of the circles. */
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
  /** Where they are now. */
  at: Places;
  #circles: Circles;
  #boards: Board[];
  #wrong: boolean[];
  /** The one that was right. The others fade then. */
  #right = -1;
  #time = 0;
  #idle = 0;
  /** The one that the player stands in, or -1. */
  here = -1;

  constructor(offer: Offer, paint: CirclePaint, light: string, tall: boolean) {
    this.offer = offer;
    this.at = offer.at[tall ? "tall" : "wide"];
    this.#circles = new Circles(paint, light, this.at.length, false);
    this.#wrong = this.at.map(() => false);
    this.#boards = offer.draw.map((draw) => {
      const board = new Board(320, 320, 1.6);
      board.draw((c, w) => draw(c, w));
      board.mesh.rotation.set(-Math.PI / 2, 0, offer.turn ?? 0);
      this.group.add(board.mesh);
      return board;
    });
    this.#place();
    this.at.forEach((_, i) => {
      this.#circles.size(i, offer.size);
    });
    this.group.add(this.#circles.group);
    this.group.position.y = offer.floor ?? 0;
  }
  #place() {
    this.at.forEach(([x, z], i) => {
      this.#circles.place(i, x, z);
    });
  }
  /** The screen may be turned in the middle of a question. */
  turn(tall: boolean) {
    const at = this.offer.at[tall ? "tall" : "wide"];
    if (at === this.at) return;
    this.at = at;
    this.#place();
  }
  /** It was chosen and isn't it, or it is. */
  mark(i: number, right: boolean) {
    if (right) {
      this.#right = i;
      this.at.forEach((_, k) => {
        this.#circles.show(k, k === i);
      });
      return;
    }
    this.#wrong[i] = true;
    this.#circles.shut(i, true);
  }
  /** Which one a point on the ground is in, or -1. `more`: metres around it that count too. */
  in(x: number, z: number, more = 0.15): number {
    return this.at.findIndex(([a, b]) => Math.hypot(x - a, z - b) < RADIUS * this.offer.size + more);
  }
  /** The one that somebody stands in now. */
  stands(x: number, z: number): number {
    const far = this.at.map(([a, b]) => Math.hypot(x - a, z - b));
    return inside(far, RADIUS * this.offer.size + 0.15, this.here);
  }
  /** Whether that is too far to still think about it. */
  far(x: number, z: number): boolean {
    const { at } = this;
    const mid = (k: 0 | 1) => at.reduce((sum, p) => sum + p[k], 0) / at.length;
    return Math.hypot(x - mid(0), z - mid(1)) > this.offer.reach;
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
      const [x, z] = this.at[i] ?? [0, 0];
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
