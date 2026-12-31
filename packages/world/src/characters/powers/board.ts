import { Vector3 } from "three";
import type { Strokes } from "./strokes";

const SKY = new Vector3(0, 1, 0);
/** Half of how long and how wide the board is, in metres. */
export const BOARD = { long: 0.82, wide: 0.21 };

/** A board of light: its edge, a line inside and a line along it. */
export class Board {
  /** Under her feet. */
  readonly middle = new Vector3();
  /** Where it goes, one metre long. */
  readonly way = new Vector3(1, 0, 0);
  /** To its side, after it was drawn. */
  readonly side = new Vector3(0, 0, 1);
  /** How much it leans into a turn, and how much of it is there. */
  lean = 0;
  open = 1;

  /** A place on its edge: the angle around it, and how far from the middle, from 0 to 1. */
  at(out: Vector3, angle: number, far = 1) {
    const s = Math.sin(angle);
    out
      .copy(this.middle)
      .addScaledVector(this.way, Math.cos(angle) * BOARD.long * this.open * far)
      .addScaledVector(this.side, Math.sign(s) * Math.abs(s) ** 0.72 * BOARD.wide * this.open * far);
    out.y += 0.09 * Math.max(0, Math.cos(angle)) ** 4 * this.open;
    return out;
  }
  /** With three lines of `air`, from `first`. `full` is how much of its edge shines. */
  draw(air: Strokes, first: number, full = 1) {
    this.side
      .crossVectors(this.way, SKY)
      .normalize()
      .applyAxisAngle(this.way, -this.lean * 0.35);
    const round = (far: number, part: number) => {
      edge.forEach((p, i) => {
        this.at(p, Math.PI + (i / (edge.length - 1)) * Math.PI * 2 * part, far);
      });
      return edge;
    };
    if (full > 0.01) air.line(first, round(1, full), 0.02, this.open);
    // What isn't full yet is only a thin line.
    air.line(first + 1, round(full < 1 ? 1 : 0.62, 1), 0.01, this.open * (full < 1 ? 0.3 : 0.75));
    this.at(tips[0], Math.PI, 0.95);
    this.at(tips[1], 0, 0.95);
    air.line(first + 2, tips, 0.013, this.open * 0.8);
  }
}
const edge = Array.from({ length: 48 }, () => new Vector3());
const tips: [Vector3, Vector3] = [new Vector3(), new Vector3()];
