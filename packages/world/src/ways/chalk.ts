import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Far } from "./far";
import { chance, colour, type Kit, soft } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * The doors in the yard of chalk. Each is drawn in the shape of what is learned behind it, with the lines that its
 * subject draws in it: rows and columns, equal slices, a height with its right angle, an arch that is divided.
 */
type Point = readonly [x: number, y: number, z?: number];
/** A line of chalk in the air. `much`: how strong it is. `inner`: it goes away when the door opens. */
export interface Stroke {
  points: readonly Point[];
  r: number;
  much: number;
  closed?: boolean;
  inner?: boolean;
  /** How far it is from straight: nobody draws with a ruler. */
  wobble?: number;
}
/** All of them as one shape. How strong each is stands in `uv`, and whether it goes away. */
export function strokes(all: readonly Stroke[]): T.BufferGeometry {
  let n = 0;
  const off = (by: number) => (chance(++n, 1.7) - 0.5) * by;
  return mergeGeometries(
    all.flatMap(({ points, r, much, closed = false, inner = false, wobble = 0.012 }) => {
      const at = points.map(([x, y, z = 0]) => new T.Vector3(x + off(wobble), y + off(wobble), z));
      // One from each point to the next, so that a corner stays sharp.
      return at.slice(closed ? 0 : 1).map((to, i) => {
        const from = at[closed ? (i || at.length) - 1 : i] as T.Vector3;
        const over = to
          .clone()
          .sub(from)
          .setLength(r * 0.5);
        const path = new T.LineCurve3(from.clone().sub(over), to.clone().add(over));
        const g = new T.TubeGeometry(path, 1, r, 5, false);
        const uv = g.getAttribute("uv");
        for (let k = 0; k < uv.count; k++) uv.setXY(k, much, inner ? 1 : 0);
        return g;
      });
    }),
  );
}
/** Chalk leaves small holes, and lies thicker here than there. `hue`, `power` and `open` are its uniforms. */
export const CHALK = `void main(){float g=vn(vO.xy*70.+vO.z*50.)*.6+vn(vO.xy*160.)*.5;gl_FragColor=vec4(hue,smoothstep(.16,.48,g)*min(1.,vU.x*power)*(1.-vU.y*open));}`;
/** So many points of a circle, from one angle to another. */
export const arc = (r: number, n: number, from = 0, to = Math.PI * 2, x = 0, y = 0): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * i) / (n - 1);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });

interface Form {
  /** Its edge, from the left foot around to the right one. */
  edge: readonly Point[];
  /** What its subject draws in it. */
  draws: readonly Omit<Stroke, "much" | "inner">[];
  glow: string;
}
const [UP, DEEP] = [0.03, -0.42];
const line = (...points: Point[]) => ({ points: points.map(([x, y]): Point => [x, y, UP]), r: 0.015 });
const THIRDS = [90, 210, 330].map((d) => (d * Math.PI) / 180);
const ROUND = 1.41;
const forms = {
  /** Three rows of three. */
  rows: {
    edge: [
      [-1.2, 0],
      [-1.2, 2.9],
      [1.2, 2.9],
      [1.2, 0],
    ],
    draws: [
      ...[-0.4, 0.4].map((x) => line([x, 0], [x, 2.9])),
      ...[0.967, 1.933].map((y) => line([-1.2, y], [1.2, y])),
    ],
    glow: "#ffb45e",
  },
  /** An arch, and its round part in three equal ones. */
  arch: {
    edge: [[-1.1, 0], ...arc(1.1, 13, Math.PI, 0, 0, 2), [1.1, 0]],
    draws: [
      line([-1.1, 2], [1.1, 2]),
      ...[60, 120].map((d) => {
        const a = (d * Math.PI) / 180;
        return line([0, 2], [Math.cos(a) * 1.1, 2 + Math.sin(a) * 1.1]);
      }),
    ],
    glow: "#7fd0e8",
  },
  /** A whole in thirds. */
  thirds: {
    edge: arc(1.4, 48, -Math.PI / 2, -Math.PI * 2.5 + (Math.PI * 2) / 48, 0, ROUND),
    draws: THIRDS.map((a) => ({
      ...line([0, ROUND], [Math.cos(a) * 1.4, ROUND + Math.sin(a) * 1.4]),
      r: 0.02,
    })),
    glow: "#ffc46b",
  },
  /** A triangle with its height, and the right angle at its foot. */
  height: {
    edge: [
      [-1.6, 0],
      [0, 3.2],
      [1.6, 0],
    ],
    draws: [line([0, 3.2], [0, 0]), { ...line([0, 0.24], [0.24, 0.24], [0.24, 0]), r: 0.019 }],
    glow: "#ff9a6b",
  },
  /** The back of the board that one came through. */
  board: {
    edge: [
      [-1.35, 0],
      [-1.35, 3.4],
      [1.35, 3.4],
      [1.35, 0],
    ],
    draws: [],
    glow: "#ffd0a0",
  },
} satisfies Record<string, Form>;
export type FormName = keyof typeof forms;
/** How high each of them is. */
export const topOf = (name: FormName) => Math.max(...forms[name].edge.map((p) => p[1]));

class Door implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #open = { value: 0 };
  readonly #power = { value: 1 };
  readonly #dust;

  constructor(kit: Kit, far: Far, { edge, draws, glow }: Form, top: number) {
    const own = { near: this.#near, load: this.#load, open: this.#open, glow: { value: colour(glow) } };
    const shape = new T.Shape(edge.map(([x, y]) => new T.Vector2(x, y)));
    // At rest one sees the street as if through dust. Whoever waits wipes it off, from the ground up.
    const view = kit.pane(
      new T.ShapeGeometry(shape, 24),
      `${Far.glsl}void main(){vec3 c=see(vec2(0.));float l=dot(c,vec3(.3,.59,.11)),edge=load*${(top + 0.8).toFixed(2)}-.4,y=vO.y+.35*(vn(vO.xy*3.)-.5);float clear=smoothstep(edge+.25,edge-.25,y),wipes=exp(-pow((y-edge)*5.,2.))*step(.01,load)*(1.-smoothstep(.9,1.,load));float dust=vn(vO.xy*9.)*.5+vn(vO.xy*31.)*.5;
 vec3 veiled=mix(c,vec3(l),.30)*(.70+.16*near)+vec3(.05,.06,.065)*dust;c=mix(veiled,c*1.06,clear)+mix(glow,vec3(1.),.4)*wipes*.5*dust;gl_FragColor=vec4(c,1.);}`,
      { ...far.uniforms, ...own },
    );
    const halo = kit.pane(
      new T.PlaneGeometry(7, 7),
      "void main(){vec2 p=(vU-.5)*2.;gl_FragColor=vec4(glow*exp(-dot(p,p)*4.2)*(.28+.16*near+.14*load),1.);}",
      own,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
    );
    halo.position.set(0, top * 0.5, -0.06);
    const middle = top / 2;
    const at = (k: number, z: number) =>
      edge.map(([x, y]): Point => [x * k, Math.max(0.02, middle + (y - middle) * k), z]);
    const corners =
      edge.length > 40 ? [6, 18, 30, 42] : edge.length > 6 ? [0, 1, 7, 13, 14] : [...edge.keys()];
    const chalk = kit.pane(
      strokes([
        { points: at(1, 0.02), r: 0.036, much: 1, closed: true },
        { points: at(1.09, 0.02), r: 0.02, much: 0.85, closed: true, wobble: 0.03 },
        // It has a depth, as if it were cut out of the air.
        { points: at(1, DEEP), r: 0.018, much: 0.5, closed: true },
        ...corners.map((i) => {
          const [x, y] = edge[i] as Point;
          return { points: [[x, y, 0.02] as Point, [x, y, DEEP] as Point], r: 0.016, much: 0.55 };
        }),
        ...draws.map((d) => ({ ...d, much: 0.8, inner: true })),
      ]),
      CHALK,
      { hue: { value: colour("#f4f8f4") }, power: this.#power, open: this.#open },
      { transparent: true, depthWrite: false },
    );
    chalk.renderOrder = 3;
    this.#dust = kit.sparks(
      36,
      (i, t) => {
        const q = (t * 0.22 + chance(i)) % 1;
        const [x, y] = edge[Math.floor(chance(i, 2) * edge.length)] as Point;
        const much = this.#near.value * (0.3 + 0.7 * this.#load.value) * Math.sin(q * Math.PI);
        return [x * (0.7 + 0.3 * chance(i, 3)), y * chance(i, 5) + q * 0.5, 0.1 + q * 0.5, much];
      },
      glow,
      0.045,
    );
    this.group.add(halo, view, chalk, this.#dust.mesh);
  }
  step({ t, near, load, open, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = load;
    this.#open.value = soft(0, 1, open);
    this.#power.value = 0.86 + 0.3 * near;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
}

/** From everywhere before them the button means one of the doors, and the arrow goes round between them. */
const YARD = 17;
const doorOf = (name: FormName, calls?: number): WayKind => {
  const form: Form = forms[name];
  const top = topOf(name);
  const half = Math.max(...form.edge.map((p) => p[0]));
  return {
    pictures: [],
    light: form.glow,
    hole: [top / 2, half],
    stand: [0, 1.75],
    calls,
    tall: { from: [0, 2.1, 5.9], to: [0, top * 0.52, 0], fov: 60 },
    wide: { from: [0, 1.9, 5.2], to: [0, top * 0.52, 0], fov: 46 },
    beyond: 2.4,
    least: 1.5,
    stops: [[0, 0, half + 0.05, 0.1, top]],
    build: (kit, far) => new Door(kit, far, form, top),
  };
};
export const rows = doorOf("rows", YARD);
export const vault = doorOf("arch", YARD);
export const thirds = doorOf("thirds", YARD);
export const height = doorOf("height", YARD);
export const board = doorOf("board");
