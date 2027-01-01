import { bytes, unpack } from "../street/load";
import { type Lit, lightOf, type PoseName } from "./poses";

/** With the cheek closed, and with a window in it that one sees through. */
export type Cheek = "" | "G";
interface File {
  names: string[];
  /** Rows, columns, and 1 when the last column is next to the first one. In the order of the sheets of the mouth. */
  sheets: [rows: number, cols: number, closed: number][];
  step: number;
  fine: number;
  light: Uint8Array;
}

/**
 * The soft light on every point of the mouth, for every position. It was worked out ahead, because no phone could do it in
 * time (model/mouth/light.py), and it lies in the file as every second point of a sheet and as what is different from the
 * mouth at ease. A number here is the root of the light, so that the dark ones are as fine as the bright ones.
 */
export class Light {
  readonly #small = new Map<string, Int16Array>();
  readonly #whole = new Map<string, Uint8Array>();
  readonly #sheets: File["sheets"];
  readonly #step: number;
  readonly #fine: number;
  /** How many numbers a position has, three for each point. */
  readonly size: number;

  constructor(file: ArrayBuffer) {
    const { names, sheets, step, fine, light } = unpack(file) as unknown as File;
    this.#sheets = sheets;
    this.#step = step;
    this.#fine = fine;
    this.size = sheets.reduce((sum, [r, c]) => sum + r * c * 3, 0);
    const n = light.length / names.length;
    names.forEach((name, k) => {
      const of = this.#small.get(name.endsWith("G") ? name.slice(0, -1) : "easy");
      const out = new Int16Array(n);
      let sum = 0;
      for (let i = 0; i < n; i++) {
        // What is written is one step after another, and the steps and where they lead are bytes that have a side.
        sum = ((sum + (light[k * n + i] as number)) << 24) >> 24;
        out[i] = sum + (name !== "easy" && of ? (of[i] as number) : 0);
      }
      this.#small.set(name, out);
    });
  }
  static async load(url: string, onBytes?: (n: number) => void, signal?: AbortSignal) {
    return new Light(await bytes(url, onBytes, signal));
  }
  /** The light of a pose, made the first time that it is asked for. */
  of(pose: PoseName, cheek: Cheek): Uint8Array {
    const name = `${pose}${cheek}`;
    const was = this.#whole.get(name);
    if (was) return was;
    const out = new Uint8Array(this.size);
    const from = lightOf(pose).map(
      ([lit, much]) => [this.#small.get(`${lit satisfies Lit}${cheek}`) as Int16Array, much] as const,
    );
    let at = 0;
    let to = 0;
    for (const [rows, cols, closed] of this.#sheets) {
      const [r, c] = [some(rows, false, this.#step), some(cols, !!closed, this.#step)];
      const n = r.length * c.length;
      /** The root of a mix of lights, at one of the points that are in the file. */
      const point = (j: number, i: number, k: number) => {
        let light = 0;
        for (const [small, much] of from)
          light += much * (small[at + k * n + j * c.length + (i % c.length)] as number) ** 2;
        return Math.sqrt(light) * this.#fine;
      };
      for (let k = 0; k < 3; k++) {
        const near = new Float32Array(n);
        for (let j = 0; j < r.length; j++)
          for (let i = 0; i < c.length; i++) near[j * c.length + i] = point(j, i, k);
        for (let y = 0; y < rows; y++) {
          const [j, j1, v] = where(y, r, rows);
          for (let x = 0; x < cols; x++) {
            const [i, i1, u] = where(x, c, cols);
            const g = (a: number, b: number) => near[a * c.length + b] as number;
            const up = g(j, i) * (1 - u) + g(j, i1) * u;
            const low = g(j1, i) * (1 - u) + g(j1, i1) * u;
            out[to + (y * cols + x) * 3 + k] = Math.round(up * (1 - v) + low * v);
          }
        }
      }
      at += n * 3;
      to += rows * cols * 3;
    }
    this.#whole.set(name, out);
    return out;
  }
}
/** Which of the points are in the file: every second one, and always the last one where a sheet ends. */
function some(n: number, closed: boolean, step: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i += step) out.push(i);
  if (!closed && out.at(-1) !== n - 1) out.push(n - 1);
  return out;
}
/** Between which two of them a point is, and how far from the first. After the last one of a round comes its first. */
function where(v: number, points: readonly number[], round: number): [number, number, number] {
  let i = Math.min(Math.floor(v / 2), points.length - 1);
  while (i > 0 && (points[i] as number) > v) i--;
  const a = points[i] as number;
  const next = i + 1 < points.length ? i + 1 : 0;
  const b = next ? (points[next] as number) : round;
  return a === v ? [i, i, 0] : [i, next, (v - a) / (b - a)];
}
