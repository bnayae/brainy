import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, type Frame, hueOf } from "./craft";
import { GROUNDS } from "./grounds";

/** East of the bridge of the thirds: a ditch in the street, and boards that cover it. One looks at it from the canal. */
const LONG = 5.6;
const DEEP = 1.3;
const BACK = -0.7;

/** One stands before it in one of three circles, and hides what is right behind it. Between them one always sees. */
const SEEN = [-2.45, -0.85, 0.85, 2.45];
/** Where the name of a board that waits there is written, from its middle: as near to it as it is always seen. */
export function asideOf(middle: number, wide: number): number {
  const fits = SEEN.map((x) => x - middle).filter((x) => Math.abs(x) < wide / 2 - 0.35);
  return fits.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a), fits[0] ?? 0);
}
/** A part of one more board: `n` of `of` parts. When it is right one sees the cuts, and what is missing of the board. */
export interface Rest {
  n: number;
  of: number;
}
/** A way that has to be covered, and boards of one length that are laid on it, one after the other. */
export class Boards {
  readonly craft: Craft;
  readonly #ditch: T.Mesh;
  readonly #rim: T.Mesh;
  #boards: T.Mesh[] = [];
  readonly #marks;
  readonly #over;
  #words: T.Mesh[] = [];
  #was = "";

  constructor(stage: Stage) {
    const craft = new Craft(stage, ...GROUNDS.boards);
    this.craft = craft;
    this.#rim = craft.add(
      craft.brick({ wide: LONG + 0.7, high: 0.06, deep: DEEP + 0.6, color: "#d8d0c4", seed: 21 }),
      0,
      0,
      BACK,
    );
    const dark = craft.mesh(
      new T.PlaneGeometry(1, DEEP).rotateX(-Math.PI / 2),
      craft.painted(512, 128, water),
    );
    this.#ditch = craft.add(dark, 0, 0.07, BACK);
    craft.solid(0, BACK, LONG + 0.7, DEEP + 0.6);
    this.#marks = craft.dashes("#ffffff", 0.05);
    this.#over = craft.dashes("#ff6a5a", 0.09);
  }
  /**
   * `way`: how long it is, in wholes. `board`: how long each board is. `many`: how many were laid, or null. A metre is as
   * long as it must be for all of it to be seen.
   */
  show(
    way: number,
    board: { n: number; of: number },
    many: number | null,
    name: string,
    right: boolean,
    rest: Rest | null = null,
  ) {
    const key = JSON.stringify([way, board, many, name, right, rest]);
    if (key === this.#was) return;
    this.#was = key;
    const { craft } = this;
    const one = board.n / board.of;
    // The last board may go on after the end of the way, and that is seen too.
    const all = Math.ceil(way / one - 0.001) * one;
    const unit = LONG / Math.max(all, 1);
    const long = way * unit;
    this.#ditch.scale.x = long;
    this.#rim.scale.x = (long + 0.7) / (LONG + 0.7);
    const left = (-all * unit) / 2;
    this.#ditch.position.x = left + long / 2;
    this.#rim.position.x = left + long / 2;
    for (const o of [...this.#boards, ...this.#words]) craft.group.remove(o);
    this.#words = [];
    const shape = {
      wide: one * unit - 0.03,
      high: 0.14,
      deep: DEEP + 0.3,
      color: hueOf(board.of),
      top: `${board.n}/${board.of}`,
    };
    // One board waits before the ditch, so that one sees how long it is.
    const waits = craft.brick({
      ...shape,
      aside: asideOf(left + (one * unit) / 2, one * unit),
      seed: board.of,
    });
    craft.group.add(waits);
    craft.send(waits, [left + (one * unit) / 2, 0, 1.25], {
      from: [left + (one * unit) / 2, 0, 1.25],
      born: 0,
      long: 0.3,
    });
    this.#boards = [waits];
    for (let i = 0; i < (many ?? 0); i++) {
      const o = craft.brick({ ...shape, seed: board.of + (i % 3) });
      craft.group.add(o);
      craft.send(o, [left + (i + 0.5) * one * unit, 0.07, BACK], {
        from: [left + (one * unit) / 2, 0.14, 1.25],
        born: 0,
        after: i * 0.16,
        long: 0.45,
        high: 0.7,
      });
      this.#boards.push(o);
    }
    // The part of a board that comes after the whole ones: in one piece, or cut into its parts when it is right.
    const from = left + (many ?? 0) * one * unit;
    const cuts = rest && (right ? rest : { n: 1, of: rest.of / rest.n });
    const piece = cuts ? (one * unit) / cuts.of : 0;
    for (let i = 0; cuts && i < cuts.n; i++) {
      const o = craft.brick({
        ...shape,
        wide: piece - 0.03,
        color: right ? hueOf(rest.of) : shape.color,
        top: right ? `1/${rest.of}` : `${rest.n}/${rest.of}`,
        seed: board.of + 3 + i,
      });
      craft.group.add(o);
      craft.send(o, [from + (i + 0.5) * piece, 0.07, BACK], {
        from: [left + (one * unit) / 2, 0.14, 1.25],
        born: 0,
        after: ((many ?? 0) + i) * 0.16,
        long: 0.45,
        high: 0.7,
      });
      this.#boards.push(o);
    }
    const covers = ((many ?? 0) + (rest ? rest.n / rest.of : 0)) * one;
    const gap: Frame[] = [];
    if (many !== null && Math.abs(covers - way) > 0.001) {
      const [a, b] = [Math.min(covers, way), Math.max(covers, way)];
      gap.push([left + ((a + b) / 2) * unit, BACK, (b - a) * unit, DEEP + 0.3, covers > way ? 0.24 : 0.1]);
    }
    this.#over.show(gap);
    // Where each whole ends.
    const missing = right && cuts ? Array.from({ length: cuts.of - cuts.n }, (_, i) => i + cuts.n) : [];
    this.#marks.show([
      ...missing.map((i): Frame => [from + (i + 0.5) * piece, BACK, piece - 0.06, DEEP + 0.25, 0.1]),
      ...Array.from({ length: Math.ceil(way - 0.001) }, (_, i): Frame => {
        const to = Math.min(way, i + 1);
        return [left + ((i + to) / 2) * unit, BACK, (to - i) * unit - 0.05, DEEP - 0.1, 0.09];
      }),
    ]);
    const w = craft.words(name, 1.15);
    this.#words.push(craft.add(w, left + long / 2, 0.5, BACK - DEEP / 2 - 0.75));
  }
  step(dt: number, cam: T.Camera, on: boolean) {
    this.craft.step(dt, cam, on);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 7.4, 10.4], [0, 0.1, 0.5], 62)
      : this.craft.shot([0, 5.4, 7.8], [0, 0.6, 0.5], 48);
  }
  dispose() {
    this.craft.dispose();
  }
}
function water(c: CanvasRenderingContext2D, w: number, h: number) {
  c.fillStyle = "#1f5f74";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgb(160 230 235 / 0.5)";
  c.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const k = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const [x, y] = [(i / 16) * w, 14 + k * (h - 28)];
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x + 14, y - 9, x + 28, y + 9, x + 44, y);
    c.stroke();
  }
  c.fillStyle = "rgb(20 24 44 / 0.4)";
  c.fillRect(0, 0, w, 20);
}
