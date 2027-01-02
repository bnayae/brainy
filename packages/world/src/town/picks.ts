import { dir } from "@brainy/language";
import { Group } from "three";
import { type CirclePaint, Circles, RADIUS } from "../street/circles";
import { inside } from "../street/inside";
import { city } from "../street/looks/city";
import { Board } from "../yard/signs";
import { halved } from "./halved";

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
  /** What is written under each of them, large enough to read on a phone. */
  words?: readonly string[];
  /** Whoever goes further than this from the middle of them goes away from the question, in metres. */
  reach: number;
  /** When the question comes one walks here first: in the picture, and in none of the circles. */
  start: readonly [x: number, z: number];
}

/** Metres: how wide a drawing is in a usual circle. */
const DRAWING = 1.42;
/** How much of a word's board is one line of it, and the most of a board that words may fill. */
const LINE = 0.43;
const FILLS = 0.97;
/** Metres: how high they are at most, and when one line of them would be too small for a phone. */
const HIGH = 0.25;
const SMALL = 0.21;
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
  #words: Board[];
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
      board.mesh.rotation.x = -Math.PI / 2;
      this.group.add(board.mesh);
      return board;
    });
    this.#words = (offer.words ?? []).map(() => {
      const board = new Board(512, 256, 1.6);
      board.mesh.rotation.x = -Math.PI / 2;
      this.group.add(board.mesh);
      return board;
    });
    this.#write();
    this.#place();
    this.at.forEach((_, i) => {
      this.#circles.size(i, offer.size);
    });
    this.group.add(this.#circles.group);
  }
  #place() {
    this.at.forEach(([x, z], i) => {
      this.#circles.place(i, x, z);
    });
  }
  /** What is written under them. All of it is as large, so that none looks like the one that is meant. */
  #write() {
    const { back, text, font } = city.marks.sign;
    const words = this.offer.words ?? [];
    this.#words.forEach((board, i) => {
      board.draw((c, w, h) => {
        const metre = w / this.#apart;
        const sized = (size: number) => {
          c.font = `700 ${size}px ${font}`;
        };
        sized(100);
        const fits = (lines: readonly string[]) =>
          Math.min(
            h * LINE,
            HIGH * metre,
            (w * FILLS * 100) / Math.max(...lines.map((t) => c.measureText(t).width)),
          );
        // Where there is no room for it beside the next one, it goes on in a second line.
        const two = fits(words) < SMALL * metre;
        const size = two ? fits(words.flatMap(halved)) : fits(words);
        sized(size);
        c.direction = dir;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = text;
        c.shadowColor = back;
        const word = words[i] ?? "";
        // Nothing but a soft shade is behind them.
        for (const blur of [26, 12, 5]) {
          c.shadowBlur = blur;
          (two ? halved(word) : [word]).forEach((t, k) => {
            c.fillText(t, w / 2, size * (0.55 + k * 1.02));
          });
        }
      });
    });
  }
  /** The screen may be turned in the middle of a question. */
  turn(tall: boolean) {
    const at = this.offer.at[tall ? "tall" : "wide"];
    if (at === this.at) return;
    this.at = at;
    this.#place();
    this.#write();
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
  /** Metres: from one of them to the next, which is as wide as its words may be. */
  get #apart() {
    const [a, b] = this.at;
    return a && b ? Math.min(1.9, Math.hypot(a[0] - b[0], a[1] - b[1])) : 1.9;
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
      const under = this.#words[i]?.mesh;
      if (!under) return;
      const deep = (this.#apart / 2) * long;
      under.scale.setScalar(Math.max(0.001, scale)).multiply({ x: this.#apart / 2, y: deep, z: 1 });
      under.position.set(x, 0.024 + up, z + RADIUS * this.offer.size + 0.05 + deep / 2);
      under.material.opacity = mesh.material.opacity;
    });
    this.#circles.step(dt, this.#right >= 0 ? this.#right : this.here, calm);
  }
  dispose() {
    this.#circles.dispose();
    for (const b of [...this.#boards, ...this.#words]) b.dispose();
  }
}
