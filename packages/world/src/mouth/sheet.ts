import * as T from "three";

/** Which part of the mouth a point belongs to, as the shader knows it (glsl.ts). */
export const PART = { face: 0, tongue: 1, tooth: 2, gum: 3, deep: 4 } as const;
type Triple = readonly [number, number, number];

/** The triangles between rows of points. `turn`: whether they look the other way. */
export function between(
  rows: readonly number[],
  cols: readonly number[],
  wide: number,
  turn: boolean,
  from = 0,
) {
  const out: number[] = [];
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < cols.length; i++) {
      const [r, s] = [from + (rows[j - 1] as number) * wide, from + (rows[j] as number) * wide];
      const [p, q] = [(cols[i - 1] as number) % wide, (cols[i] as number) % wide];
      out.push(
        ...(turn ? [r + p, s + p, r + q, r + q, s + p, s + q] : [r + p, r + q, s + p, r + q, s + q, s + p]),
      );
    }
  return out;
}
/** From 0 to the last one, every so many of them, and always the last. */
export const every = (step: number, last: number) =>
  Array.from({ length: Math.ceil(last / step) + 1 }, (_, i) => Math.min(last, i * step));

/** What is drawn of a part: its points, with the light on them in a buffer of its own. */
export class Form {
  readonly mesh: T.Mesh;
  /** The light on every point, three bytes for each. */
  readonly light: Uint8Array;
  /** `few`: the triangles between every second point. In the size of a screen nobody sees the others. */
  constructor(
    readonly shape: T.BufferGeometry,
    private readonly few: number[],
  ) {
    const points = (shape.attributes.position as T.BufferAttribute).count;
    this.light = new Uint8Array(points * 3).fill(128);
    shape.setAttribute("lit", new T.BufferAttribute(this.light, 3, true));
    this.mesh = new T.Mesh(shape);
    this.mesh.frustumCulled = false;
  }
  /** From here on it is only drawn and never worked out again, so the few triangles do. */
  simple() {
    this.shape.setIndex(this.few);
  }
  lighten() {
    (this.shape.attributes.lit as T.BufferAttribute).needsUpdate = true;
  }
}
/** A sheet of points, rows by columns, that is moved again and again. */
export class Sheet extends Form {
  readonly at: Float32Array;
  readonly colours: Float32Array;
  /** Of each point: its part, how wet it is, and two more that each part uses in its own way. */
  readonly how: Float32Array;
  constructor(
    readonly rows: number,
    readonly cols: number,
    {
      part,
      wet,
      closed = false,
      flip = false,
    }: { part: number; wet: number; closed?: boolean; flip?: boolean },
  ) {
    const n = rows * cols;
    const at = new Float32Array(n * 3);
    const colours = new Float32Array(n * 3).fill(1);
    const how = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) how.set([part, wet, 0, 0], i * 4);
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.BufferAttribute(at, 3));
    shape.setAttribute("normal", new T.BufferAttribute(new Float32Array(n * 3), 3));
    shape.setAttribute("color", new T.BufferAttribute(colours, 3));
    shape.setAttribute("how", new T.BufferAttribute(how, 4));
    const around = closed ? cols : cols - 1;
    shape.setIndex(between(every(1, rows - 1), every(1, around), cols, flip));
    super(shape, between(every(2, rows - 1), every(2, around), cols, flip));
    this.at = at;
    this.colours = colours;
    this.how = how;
  }
  point(row: number, col: number) {
    return row * this.cols + col;
  }
  put(row: number, col: number, place: Triple) {
    this.at.set(place, this.point(row, col) * 3);
  }
  get(row: number, col: number): Triple {
    const n = this.point(row, col) * 3;
    return [this.at[n] as number, this.at[n + 1] as number, this.at[n + 2] as number];
  }
  paint(row: number, col: number, { r, g, b }: T.Color) {
    this.colours.set([r, g, b], this.point(row, col) * 3);
  }
  done(painted: boolean) {
    for (const name of painted ? ["position", "color", "how"] : ["position"])
      (this.shape.attributes[name] as T.BufferAttribute).needsUpdate = true;
    this.shape.computeVertexNormals();
  }
}
