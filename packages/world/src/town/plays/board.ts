import * as T from "three";
import type { Craft } from "./craft";
import { CUTS } from "./cut-map";
import { things } from "./cutouts";

// The board that the apples lie on, as it was painted: its posts, its rails and its planks are cut out of one painting, and
// only the planks are longer or shorter, so its wood and its line are as large as they were painted on a board of any size.

/** How wide its posts and its rails are in the painting, and how high the planks of two rows are. */
const [POST, TOP, FOOT] = [108, 108, 122] as const;
/** So many points of the painting are as long as 1. */
const FINE = 650;
/** How much its rails reach over what lies next to them. */
export const FRAME = { post: 0.15, rail: 0.17 } as const;
const PAINT = {
  vertexShader: `attribute float tone;varying vec2 u;varying float k;void main(){u=uv;k=1.-tone;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D map;varying vec2 u;varying float k;void main(){vec4 c=texture2D(map,u,-.6);if(c.a<.04)discard;gl_FragColor=vec4(c.rgb*k,c.a);}`,
};
type Box = readonly [x0: number, y0: number, x1: number, y1: number];
type Quad = readonly [at: Box, of: Box, z?: number, dark?: number];

/** How a flat piece of the painting is drawn. */
function piece(craft: Craft, order: number) {
  const paint = craft.own(
    new T.ShaderMaterial({
      ...PAINT,
      uniforms: { map: { value: null } },
      transparent: true,
      side: T.DoubleSide,
    }),
  );
  const mesh = new T.Mesh(craft.own(new T.BufferGeometry()), paint);
  mesh.renderOrder = order;
  mesh.frustumCulled = false;
  return { mesh, paint };
}

/** The checked cloth over the board. It is as high as the board needs: whole squares of it are left out, or come twice. */
export class Cloth {
  readonly mesh: T.Mesh;
  #has = false;
  #much = -1;
  #key = "";
  constructor(craft: Craft) {
    const { mesh, paint } = piece(craft, 3.2);
    this.mesh = mesh;
    mesh.visible = false;
    craft.own({
      dispose: things.use((t) => {
        paint.uniforms.map = { value: t };
        this.#has = true;
        this.mesh.visible = this.#much > 0;
      }),
    });
  }
  /** `w` and `h`: how wide and high it is once it hangs. `much`: how far it came down, and the rest of it is rolled up. */
  set(w: number, h: number, much: number) {
    this.#much = much;
    this.mesh.visible = this.#has && much > 0.01;
    const key = `${w} ${h} ${much}`;
    if (key === this.#key || !this.mesh.visible) return;
    this.#key = key;
    const [W, H] = CUTS.cloth.size;
    const needs = (h * W) / w;
    const gone = Math.round((H - needs) / SQUARES) * SQUARES;
    const k = h / (H - gone);
    const down = (H - gone) * much;
    const quads: Quad[] = [];
    const line = (from: number, to: number, off: number, at = from, z = 0, dark = 0, high = to - from) =>
      quads.push([[-w / 2, -at * k, w / 2, -(at + high) * k], [0, from + off, W, to + off], z, dark]);
    line(0, Math.min(down, MIDDLE), 0);
    if (down > MIDDLE) line(MIDDLE, down, gone);
    if (much < 0.985) {
      // What is rolled up: lighter above, and dark where it turns to the board.
      const r = (34 + 60 * Math.sqrt(1 - much)) * 1;
      line(MIDDLE, MIDDLE + SQUARES * 0.55, 0, down - r * 0.5, 0.05, 0, r * 0.6);
      line(MIDDLE + SQUARES * 0.55, MIDDLE + SQUARES, 0, down + r * 0.1, 0.05, 0.3, r * 0.5);
    }
    fill(this.mesh.geometry, CUTS.cloth, quads);
  }
}
/** One row of its squares and the next one, and where rows may be left out. */
const SQUARES = 87.5;
const MIDDLE = 330;

export class Board {
  readonly mesh: T.Mesh;
  readonly legs: T.Mesh;
  constructor(craft: Craft) {
    const board = piece(craft, 2.2);
    const legs = piece(craft, 2.1);
    this.mesh = board.mesh;
    this.legs = legs.mesh;
    // What it carries lies over their upper ends.
    legs.paint.depthWrite = false;
    this.mesh.visible = this.legs.visible = false;
    craft.own({
      dispose: things.use((t) => {
        board.paint.uniforms.map = legs.paint.uniforms.map = { value: t };
        this.mesh.visible = this.legs.visible = true;
      }),
    });
  }
  /** What lies on it is so wide and so high, in so many rows. */
  set(w: number, h: number, rows: number) {
    const [W, H] = CUTS.board.size;
    const quads: [at: Box, of: Box][] = [];
    const { post, rail } = FRAME;
    const [l, r, b, t] = [-w / 2, w / 2, -h / 2, h / 2];
    // Half of its length is from its left end, and half from its right.
    const long = Math.min((w / 2) * FINE, (W - POST * 2) / 2);
    const left = [POST, POST + long] as const;
    const right = [W - POST - long, W - POST] as const;
    const line = (y0: number, y1: number, v0: number, v1: number) => {
      quads.push(
        [
          [l, y0, 0, y1],
          [left[0], v0, left[1], v1],
        ],
        [
          [0, y0, r, y1],
          [right[0], v0, right[1], v1],
        ],
      );
    };
    const planks = H - TOP - FOOT;
    const each = h / rows;
    for (let i = 0; i < rows; i += 2) {
      const two = i + 1 < rows;
      line(t - i * each, t - (i + (two ? 2 : 1)) * each, TOP, TOP + planks * (two ? 1 : 0.5));
    }
    line(t + rail, t, 0, TOP);
    line(b, b - rail, H - FOOT, H);
    for (const [x0, x1, u0, u1] of [
      [l - post, l, 0, POST],
      [r, r + post, W - POST, W],
    ] as const) {
      quads.push(
        [
          [x0, t + rail, x1, 0],
          [u0, 0, u1, H / 2],
        ],
        [
          [x0, 0, x1, b - rail],
          [u0, H / 2, u1, H],
        ],
      );
    }
    fill(this.mesh.geometry, CUTS.board, quads);
  }
  /** Its legs: so far apart, and so high. Behind those before it one sees two more, in the dark. */
  stands(wide: number, high: number) {
    const { size } = CUTS.leg;
    const w = 0.17;
    fill(
      this.legs.geometry,
      CUTS.leg,
      [-0.33, 0].flatMap((z) =>
        [-1, 1].map(
          (e) =>
            [
              [e * (wide + z * 0.4) - w / 2, high, e * (wide + z * 0.4) + w / 2, -0.02],
              [0, 0, size[0], size[1]],
              z,
              z ? 0.5 : 0.14,
            ] as const,
        ),
      ),
    );
  }
}
/** Flat pieces of a part: where each of them is, and what of the painting lies on it. */
function fill(
  shape: T.BufferGeometry,
  { at, size }: { at: readonly number[]; size: readonly number[] },
  quads: readonly Quad[],
) {
  const [x = 0, y = 0, w = 1, h = 1] = at;
  const [W = 1, H = 1] = size;
  const p: number[] = [];
  const u: number[] = [];
  const t: number[] = [];
  const n: number[] = [];
  quads.forEach(([[x0, y0, x1, y1], [u0, v0, u1, v1], z = 0, dark = 0], i) => {
    p.push(x0, y0, z, x1, y0, z, x0, y1, z, x1, y1, z);
    t.push(dark, dark, dark, dark);
    for (const [a, b] of [
      [u0, v0],
      [u1, v0],
      [u0, v1],
      [u1, v1],
    ] as const)
      u.push(x + (a / W) * w, 1 - (y + (b / H) * h));
    n.push(...[0, 2, 1, 1, 2, 3].map((k) => i * 4 + k));
  });
  shape.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  shape.setAttribute("uv", new T.Float32BufferAttribute(u, 2));
  shape.setAttribute("tone", new T.Float32BufferAttribute(t, 1));
  shape.setIndex(n);
}
