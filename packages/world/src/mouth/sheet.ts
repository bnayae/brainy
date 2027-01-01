import * as T from "three";

/** Which part of the mouth a point belongs to, as the shader knows it (glsl.ts). */
export const PART = { face: 0, tongue: 1, tooth: 2, gum: 3, deep: 4 } as const;
type Triple = readonly [number, number, number];

/** What is drawn of a part: its points, with the light on them in a buffer of its own. */
export class Form {
  readonly mesh: T.Mesh;
  /** The light on every point, three bytes for each. */
  readonly light: Uint8Array;
  constructor(readonly shape: T.BufferGeometry) {
    const points = (shape.attributes.position as T.BufferAttribute).count;
    this.light = new Uint8Array(points * 3).fill(128);
    shape.setAttribute("lit", new T.BufferAttribute(this.light, 3, true));
    this.mesh = new T.Mesh(shape);
    this.mesh.frustumCulled = false;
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
    const index: number[] = [];
    for (let j = 0; j < rows - 1; j++)
      for (let i = 0; i < (closed ? cols : cols - 1); i++) {
        const [a, b] = [j * cols + i, j * cols + ((i + 1) % cols)];
        const [d, e] = [a + cols, b + cols];
        index.push(...(flip ? [a, d, b, b, d, e] : [a, b, d, b, e, d]));
      }
    shape.setIndex(index);
    super(shape);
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
