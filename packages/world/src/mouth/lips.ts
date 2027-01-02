import * as T from "three";
import { face, turnAt } from "./head";
import { bell, clamp, curve, lerp, pow, smooth as sm } from "./math";
import type { Pose } from "./poses";
import { PART, Sheet } from "./sheet";

/** The hinge of the jaw. */
export const HINGE = { y: 2.4, z: -8.4 };
/** Where a point that belongs to the jaw is, when the jaw dropped so far. */
export function swing(y: number, z: number, jaw: number): [y: number, z: number] {
  const [c, s] = [Math.cos(jaw), Math.sin(jaw)];
  const [f, h] = [z - HINGE.z, y - HINGE.y];
  return [HINGE.y + h * c - f * s, HINGE.z + f * c + h * s];
}
export type Place = [x: number, y: number, z: number];
/** What of a pose moves the lips and the face. */
type Lips = Pick<Pose, "jaw" | "up" | "low" | "round" | "spread" | "smile" | "bite">;
/** The first rows go over the lip, from inside the mouth. The others go from its edge out over the face. */
export const LIP = 34;

/** Her lips, and the lower half of her face in one sheet with them. */
export class Face extends Sheet {
  /** Every point while the mouth is shut: the face that was drawn. */
  #shut: Float32Array | null = null;

  constructor() {
    super(92, 128, { part: PART.face, wet: 0.5, closed: true });
    const shut = new Float32Array(this.at.length);
    const place = this.#ring({ jaw: 0, up: -0.14, low: -0.06, round: 0, spread: 0, smile: 0, bite: 0 });
    for (let j = 0; j < this.rows; j++)
      for (let i = 0; i < this.cols; i++) shut.set(place(j, i), this.point(j, i) * 3);
    this.#shut = shut;
    this.#drawing(shut);
    this.#paints();
  }
  /** Where her painted skin falls on the face: as one sees it from the side, from far away. */
  #drawing(shut: Float32Array) {
    const still = new T.BufferGeometry();
    still.setAttribute("position", new T.BufferAttribute(shut, 3));
    still.setIndex(this.shape.index);
    still.computeVertexNormals();
    const normals = (still.attributes.normal as T.BufferAttribute).array;
    still.dispose();
    const eye = { x: 33 / 2 / Math.tan((14 * Math.PI) / 360), y: 3.9, z: -6.2 };
    // The picture of her skin is this part of the drawing, which is a thousand units across.
    const [left, top, right, bottom] = [149.725, 399.725, 559.753, 699.863];
    const UNIT = 0.046;
    // The size of the drawing is measured in the middle of the lips.
    const size = (x: number) => eye.x / (eye.x - x);
    const on = new Float32Array(this.rows * this.cols * 2);
    const much = new Float32Array(this.rows * this.cols);
    for (let n = 0; n < much.length; n++) {
      const [x, y, z] = [shut[n * 3] as number, shut[n * 3 + 1] as number, shut[n * 3 + 2] as number];
      const k = size(Math.abs(x));
      const across = 255 - ((z - eye.z) * k - (0.9 - eye.z)) / UNIT;
      const down = 577 - ((y - eye.y) * k - (-0.2 - eye.y)) / UNIT;
      on[n * 2] = (across - left) / (right - left);
      on[n * 2 + 1] = 1 - (down - top) / (bottom - top);
      const turned = sm(0.25, 0.72, Math.abs(normals[n * 3] as number));
      much[n] = n >= this.cols * (LIP - 8) ? turned * sm(5, 4.2, y) : 0;
    }
    this.shape.setAttribute("drawnAt", new T.BufferAttribute(on, 2));
    this.shape.setAttribute("drawn", new T.BufferAttribute(much, 1));
  }
  #paints() {
    const [skin, lip, wet, deep] = ["#f0c8a2", "#dd8a7a", "#cf6a66", "#d98880"].map(
      (c) => new T.Color(c),
    ) as [T.Color, T.Color, T.Color, T.Color];
    const colour = new T.Color();
    for (let j = 0; j < this.rows; j++) {
      const u = j / (LIP - 1);
      const inside = j < LIP;
      if (!inside) colour.copy(lip).lerp(skin, sm(0, 2.2, j - LIP + 0.6));
      else if (u < 0.42) colour.copy(deep).lerp(wet, u / 0.42);
      else colour.copy(wet).lerp(lip, sm(0.42, 0.66, u));
      for (let i = 0; i < this.cols; i++) {
        this.paint(j, i, colour);
        const wetness = inside ? lerp(0.75, 0.42, sm(0.5, 1, u)) : 0.06;
        this.how.set([wetness, inside ? sm(0.52, 0.72, u) : 1, inside ? 0 : 1], this.point(j, i) * 4 + 1);
      }
    }
    for (const name of ["color", "how"])
      (this.shape.attributes[name] as T.BufferAttribute).needsUpdate = true;
  }
  set(pose: Lips) {
    const place = this.#ring(pose);
    for (let j = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++) this.put(j, i, place(j, i));
    this.done(false);
  }
  /** One picture of the lips: from a row and a column to a place. */
  #ring({ jaw, up, low, round, spread, smile, bite }: Lips): (row: number, col: number) => Place {
    const wide = lerp(2.3, 1.15, round) + 0.3 * spread + 0.26 * smile;
    const lower = swing(-0.16, 0.9, jaw)[0] + low;
    const open = sm(0.4, 2.8, up - lower);
    const middle = lerp(up, lower, lerp(0.5, 0.42, open));
    /** How far the lower lip is drawn in, most of all in its middle. */
    const tuck = (cos: number) => 0.42 * bite * (1 - 0.6 * cos * cos);
    const around = Array.from({ length: this.cols }, (_, i) => {
      const t = (i / this.cols) * Math.PI * 2;
      const [cos, sin] = [Math.cos(t), Math.sin(t)];
      const q = Math.abs(sin);
      const x = wide * pow(cos, lerp(1, 0.9, open)) * (1 - 0.05 * open * q);
      const y =
        middle +
        ((sin >= 0 ? up : lower) - middle) * q ** (lerp(0.72, 0.86, open) + 0.35 * smile) +
        smile * (0.74 * Math.abs(cos) ** 2.2 - 0.14);
      const nx = cos * lerp(0.6, 1, open);
      const l = Math.hypot(nx, sin) || 1;
      // How thick it is there: a bow above, fuller below, and thin towards the corners and in a smile.
      const bow = 0.5 * (1 + 0.18 * bell(Math.abs(x), 0.42 * (wide / 2.3), 0.3) - 0.16 * bell(x, 0, 0.24));
      const full = lerp(bow, 0.66, sm(0.3, -0.3, sin)) * lerp(0.42, 1, sm(0, 0.75, q));
      const thick = full * lerp(1, 0.86, open) * (1 - 0.26 * smile);
      const down = sm(0.45, -0.45, sin);
      const z =
        lerp(1.02, 0.9, down) * lerp(1, 0.86, open) +
        0.5 * round -
        lerp(0.36, 0.3, open) * x * x +
        0.45 * smile * Math.abs(cos) ** 4 -
        down * (1.5 * (1 - Math.cos(jaw)) + 0.55 * Math.sin(jaw)) -
        down * tuck(cos);
      const tight = 1 - 0.95 * smile * cos ** 4;
      const over = [
        [0.62 * tight, z - 0.92],
        [0.3 * tight, z - 0.74],
        [0.06, z - 0.46],
        [0, z - 0.18],
        [0.16 * thick, z + 0.07],
        [0.5 * thick, z + 0.16],
        [0.85 * thick, z + 0.07],
        [thick, z - 0.02],
      ] as const;
      const edge: Place = [x + (nx / l) * thick, y + (sin / l) * thick, z - 0.02];
      return { x, y, nx: nx / l, ny: sin / l, over, edge, cos, sin, q };
    });
    /** Every place of the face follows the jaw as much as it belongs to it, and the cheek is lifted by a smile. */
    const move = ([x, y, z]: Place): Place => {
      const k = sm(0.35, -1.5, y + 0.1 * Math.abs(x)) * sm(-8.6, -5.4, z) * lerp(0.3, 1, sm(-6.4, -4, y));
      const [y1, z1] = swing(y, z, jaw);
      const lift = smile * bell(Math.abs(x), 3.5, 1.1) * bell(y, 1.5, 1);
      return [
        x * (1 - 0.05 * open * k) * (1 + 0.05 * lift),
        lerp(y, y1, k) + 0.18 * lift,
        lerp(z, z1, k) + 0.34 * lift,
      ];
    };
    const shut = this.#shut;
    const was = (row: number, col: number): Place => {
      const n = this.point(row, col) * 3;
      return [shut?.[n] ?? 0, shut?.[n + 1] ?? 0, shut?.[n + 2] ?? 0];
    };
    return (row, col) => {
      const c = around[col] as (typeof around)[number];
      if (row < LIP) {
        const [out, z] = curve(c.over, row / (LIP - 1));
        return [c.x + c.nx * out, c.y + c.ny * out, z];
      }
      const f = (row - LIP + 1) / (this.rows - LIP);
      const [ex, ey, ez] = c.edge;
      if (!shut) {
        const turn = turnAt(ex, ey);
        const g = f ** 1.25;
        const far = c.sin >= 0 ? lerp(0.6, 7.4, c.q ** 0.8) : lerp(0.6, -7.2, c.q ** 0.7);
        const [x, y, z] = face(lerp(turn, 1.3 * pow(c.cos, 0.75), g), lerp(ey, far, g));
        const [x0, , z0] = face(turn, ey);
        const k = 1 - sm(0, 0.42, f);
        return [x + (ex - x0) * k, y, z + (ez - z0) * k];
      }
      const [x, y, z] = move(was(row, col));
      const [x0, y0, z0] = move(was(LIP - 1, col));
      const k = clamp(1 - f) ** 2.4;
      // The lip that is drawn in takes little of the chin with it.
      const inward = sm(0.45, -0.45, c.sin) * tuck(c.cos);
      return [x + (ex - x0) * k, y + (ey - y0) * k, z + (ez - z0 + inward) * k - inward * clamp(1 - f) ** 7];
    };
  }
}
