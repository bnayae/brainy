import * as T from "three";
import { swing } from "./lips";
import { bell, clamp, curve, lerp, pow, smooth as sm } from "./math";
import type { Pose } from "./poses";
import { PART, Sheet } from "./sheet";

/** The roof of the mouth: the ridge, the hard part, and the soft part that can hang. */
export class Roof extends Sheet {
  constructor() {
    super(60, 56, { part: PART.gum, wet: 0.5, flip: true });
  }
  set({ velum }: Pose) {
    const hangs = 1 - velum;
    const line = [
      [-0.34, 0.74],
      [-0.66, 0.92],
      [-0.95, 1.1],
      [-1.3, 1.55],
      [-1.93, 1.98],
      [-3, 2.2],
      [-4.58, 2.2],
      [-5.5, 2.06 - 0.35 * hangs],
      [-6.2, 1.72 - 0.85 * hangs],
      [-6.75, 1.28 - 1.15 * hangs],
    ] as const;
    const colour = new T.Color();
    for (let j = 0; j < this.rows; j++) {
      const [z, high] = curve(line, j / (this.rows - 1));
      const back = sm(-4.6, -6.6, z);
      const bow = 2.82 * Math.sqrt(Math.max(0, 1 - (1 + Math.min(0, z) / 5) ** 2));
      const wide = lerp(Math.max(0.35, bow - 0.34), 2.45, back);
      const side = lerp(0.7, 0.1, sm(-5.9, -6.8, z));
      colour.copy(HARD).lerp(SOFT, sm(-3.8, -5.6, z));
      for (let i = 0; i < this.cols; i++) {
        const u = (i / (this.cols - 1)) * 2 - 1;
        const q = Math.abs(u);
        const folds =
          0.045 *
          Math.sin(z * 8.5 + q * 2.6) *
          bell(z, -1.7, 0.8) *
          sm(0.06, 0.3, q) *
          (1 - sm(0.55, 0.9, q));
        const seam = -0.05 * bell(u, 0, 0.06) * sm(-1, -1.6, z) * (1 - back);
        const y = side + (high - side) * (1 - q ** lerp(2.6, 2.3, back));
        this.put(j, i, [wide * u * (1 - 0.04 * back), y + folds + seam, z - 0.25 * back * (1 - q * q)]);
        this.paint(j, i, colour);
        this.how[this.point(j, i) * 4 + 2] = 1;
      }
    }
    this.done(true);
  }
}
/** What hangs at its end. */
export class Uvula extends Sheet {
  constructor() {
    super(18, 20, { part: PART.deep, wet: 0.5, closed: true });
  }
  set({ velum }: Pose) {
    const high = 1.34 - 1.15 * (1 - velum);
    for (let j = 0; j < this.rows; j++) {
      const t = j / (this.rows - 1);
      const r = 0.3 * (1 - 0.3 * t) * Math.sqrt(Math.max(0, 1 - clamp((t - 0.68) / 0.32) ** 2));
      for (let i = 0; i < this.cols; i++) {
        const a = (i / this.cols) * Math.PI * 2;
        this.put(j, i, [r * Math.cos(a), high + 0.25 - 1.15 * t, -6.95 + r * 0.85 * Math.sin(a) - 0.1 * t]);
        this.paint(j, i, SOFT);
        this.how[this.point(j, i) * 4 + 2] = 0.3;
      }
    }
    this.done(true);
  }
}

/** The first rows of the room go from the lips into it. */
const NEAR = 8;
/** The cheeks, the floor under the tongue, the arch at the back, and the way down. It begins where the lips end. */
export class Room extends Sheet {
  constructor() {
    super(64, 128, { part: PART.deep, wet: 0.35, closed: true });
  }
  set({ jaw }: Pose, lips: Sheet) {
    const floor = (y: number, z: number) => swing(y, z, jaw)[0];
    const [f0, f1, f2] = [floor(-1.35, -0.6), floor(-1.75, -2.4), floor(-1.8, -4.8)];
    /** From the front to the throat: how far back, up to where, down to where, and how wide. */
    const line = [
      [-1.2, 1.9, f0, 2.45],
      [-1.9, 2.1, lerp(f0, f1, 0.6), 2.7],
      [-2.9, 2.5, f1, 2.95],
      [-4.4, 2.6, f2, 3],
      [-5.7, 2.4, lerp(f2, -2.9, 0.6), 2.6],
      [-6.5, 2, -3.1, 1.95],
      [-7.05, 1.8, -3.6, 2.15],
      [-7.7, 1.2, -4.4, 2],
      [-8.2, -0.6, -5.2, 1.7],
      [-8.4, -2.8, -6.6, 1.35],
      [-8.5, -5, -8.2, 1],
      [-8.5, -7.4, -9.6, 0.7],
    ] as const;
    const colour = new T.Color();
    for (let j = 0; j < this.rows; j++) {
      const t = Math.max(0, (j - NEAR) / (this.rows - 1 - NEAR));
      const [far, top, bottom, wide] = curve(line, t);
      const down = sm(0.62, 0.95, t);
      const into = j < NEAR ? sm(0, 1, j / NEAR) : 1;
      if (t < 0.45) colour.copy(CHEEK).lerp(THROAT, sm(0.2, 0.6, t) * 0.8);
      else colour.copy(THROAT).lerp(DARK, sm(0.5, 0.95, t));
      for (let i = 0; i < this.cols; i++) {
        const a = (i / this.cols) * Math.PI * 2;
        const v = Math.sin(a);
        let x = pow(Math.cos(a), 0.82) * wide;
        let y = (top + bottom) / 2 + (pow(v, 0.82) * (top - bottom)) / 2;
        let z = far + down * (v < 0 ? 1.9 * Math.abs(v) ** 0.8 : 0);
        if (into < 1 || t < 0.3) {
          const [ex, ey, ez] = lips.get(0, i);
          z = Math.min(z, ez - 0.02 * j);
          [x, y, z] = [lerp(ex, x, into), lerp(ey, y, into), lerp(ez, z, into)];
        }
        this.put(j, i, [x, y, z]);
        this.paint(j, i, colour);
      }
    }
    this.done(true);
  }
}
const [HARD, SOFT] = [new T.Color("#e3a095"), new T.Color("#d98a80")];
const [CHEEK, THROAT, DARK] = [new T.Color("#d98880"), new T.Color("#b9605c"), new T.Color("#7c3438")];

/** Her neck, for what is seen under the chin. It never moves. */
export function neck(): Sheet {
  const out = new Sheet(14, 64, { part: PART.face, wet: 0.1, closed: true });
  const skin = new T.Color("#f0c8a2");
  for (let j = 0; j < out.rows; j++)
    for (let i = 0; i < out.cols; i++) {
      const t = j / (out.rows - 1);
      const a = (i / out.cols) * Math.PI * 2;
      const r = lerp(3.9, 3.5, sm(0, 0.5, t)) + 0.8 * sm(0.7, 1, t);
      out.put(j, i, [r * 1.02 * Math.cos(a), lerp(-4, -17, t), -8.9 - 0.8 * t + r * 0.98 * Math.sin(a)]);
      out.paint(j, i, skin);
      const n = out.point(j, i);
      out.how.set([PART.face, 0.1, 1, 2], n * 4);
      const light = 0.07 + 0.34 * sm(0.1, 0.5, t);
      out.light.set(
        [1, 0.92, 0.9].map((k) => Math.round(255 * Math.sqrt((light * k) / 2))),
        n * 3,
      );
    }
  // It wears no drawing.
  const points = out.rows * out.cols;
  out.shape.setAttribute("drawnAt", new T.BufferAttribute(new Float32Array(points * 2), 2));
  out.shape.setAttribute("drawn", new T.BufferAttribute(new Float32Array(points), 1));
  out.done(true);
  out.lighten();
  return out;
}
