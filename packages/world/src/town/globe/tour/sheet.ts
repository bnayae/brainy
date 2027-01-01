import * as T from "three";
import { lettering } from "../../../street/marks";
import {
  along,
  areaIn,
  areaOf,
  boxOf,
  type Cell,
  type Fit,
  lighter,
  middleOf,
  type Point,
  type Shape,
  within,
} from "./fit";

/** So many points of the canvas for a step of the picture: sharp on a phone. */
const FINE = 3;
/** Room around a shape for its edge and its shadow, in steps. */
const ROOM = 12;
/** How thick it is, in steps: one looks at it a little from above. */
const DEEP = 5;
interface Paper {
  face: string;
  light: string;
  side: string;
  low: string;
}
const LINE = "#fffbe8";
const PAPER: Paper = { face: "#e2cfa4", light: "#f9efd6", side: "#a9763f", low: "#6b4423" };
/** The one that is measured with. */
export const SMALL: Paper = { face: "#f7cf57", light: "#fff3bd", side: "#a86f1c", low: "#70420c" };
/** One after the other, so that no two neighbours look the same. */
const COLOURS = [
  "#7fb25c",
  "#ec9f4b",
  "#58a7b5",
  "#dd6f55",
  "#a78cd0",
  "#d3b93f",
  "#e58fa0",
  "#5fb592",
  "#c58a55",
  "#7f9bdc",
];
const colourOf = (i: number) => COLOURS[i % COLOURS.length] as string;
const SIGN = { back: "#1b1420", text: "#ffffff", font: '"Rubik Variable", sans-serif' };
const plane = () =>
  new T.ShaderMaterial({
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    uniforms: { t: { value: null }, much: { value: 1 } },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;uniform sampler2D t;uniform float much;void main(){vec4 c=texture2D(t,v);gl_FragColor=c*much;}",
  });

/** What is in a shape already: of each cell which of its inner ones, or all of it. */
export type In = ReadonlySet<string>;
export const nameOf = (cell: number, inner = -1) => (inner < 0 ? `${cell}` : `${cell}.${inner}`);

/** A country cut out of thick paper. It is measured in steps of the picture, and its middle is at 0. */
export class Sheet {
  readonly mesh: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  /** Steps for a kilometre. */
  readonly scale: number;
  readonly wide: number;
  readonly high: number;
  readonly #middle: Point;
  readonly #shape: Shape;
  readonly #canvas = document.createElement("canvas");
  #paper: HTMLCanvasElement | null = null;
  readonly #map: T.Texture;
  readonly #paint: Paper;

  constructor(shape: Shape, scale: number, paint = PAPER) {
    this.#shape = shape;
    this.scale = scale;
    this.#paint = paint;
    const [west, east, south, north] = boxOf(shape.rings);
    this.#middle = [(west + east) / 2, (south + north) / 2];
    this.wide = (east - west) * scale;
    this.high = (north - south) * scale;
    const [w, h] = [this.wide + 2 * ROOM, this.high + 2 * ROOM + DEEP];
    this.#canvas.width = Math.ceil(w * FINE);
    this.#canvas.height = Math.ceil(h * FINE);
    this.#map = new T.Texture(this.#canvas);
    this.#map.premultiplyAlpha = true;
    this.#map.minFilter = T.LinearFilter;
    this.#map.generateMipmaps = false;
    this.mesh = new T.Mesh(new T.PlaneGeometry(w, h).translate(0, -DEEP / 2, 0), plane());
    (this.mesh.material.uniforms.t as { value: T.Texture }).value = this.#map;
    this.#empty();
  }
  /** How much one sees of it, from 0 to 1. */
  set much(k: number) {
    (this.mesh.material.uniforms.much as { value: number }).value = k;
    this.mesh.visible = k > 0.01;
  }
  /** Where a point of the country is, in steps from the middle of the sheet: to the right, and up. */
  at([x, y]: Point): Point {
    return [(x - this.#middle[0]) * this.scale, (y - this.#middle[1]) * this.scale];
  }
  #path(rings: readonly (readonly Point[])[]): Path2D {
    const p = new Path2D();
    for (const ring of rings) {
      ring.forEach((q, i) => {
        const [x, y] = this.at(q);
        if (i) p.lineTo(x, y);
        else p.moveTo(x, y);
      });
      p.closePath();
    }
    return p;
  }
  /** Ready to draw in steps, with the middle at 0 and up as up. */
  #pen() {
    const c = this.#canvas.getContext("2d");
    c?.setTransform(FINE, 0, 0, -FINE, (this.wide / 2 + ROOM) * FINE, (this.high / 2 + ROOM) * FINE);
    if (c) c.lineJoin = "round";
    return c;
  }
  /** Towards its edge it is a little darker, as if it bent down there. */
  #edge(c: CanvasRenderingContext2D, own: Path2D) {
    c.strokeStyle = this.#paint.low;
    for (const [wide, much] of [
      [13, 0.05],
      [8, 0.07],
      [4, 0.1],
    ] as const) {
      c.globalAlpha = much;
      c.lineWidth = wide;
      c.stroke(own);
    }
    c.globalAlpha = 1;
  }
  #line(c: CanvasRenderingContext2D, own: Path2D) {
    c.strokeStyle = LINE;
    c.lineWidth = 1.3;
    c.stroke(own);
  }
  /** The empty paper: its shadow, its side, and then its face. */
  #empty() {
    const c = this.#pen();
    if (!c) return;
    const own = this.#path(this.#shape.rings);
    const { face, light, side, low } = this.#paint;
    c.save();
    c.shadowColor = "rgba(20,12,30,.55)";
    c.shadowBlur = 7 * FINE;
    c.shadowOffsetY = (DEEP + 2) * FINE;
    c.fillStyle = low;
    c.fill(own, "evenodd");
    c.restore();
    for (let d = DEEP; d > 0; d -= 0.5) {
      c.save();
      c.translate(d * 0.28, -d);
      c.fillStyle = d > DEEP * 0.55 ? low : side;
      c.fill(own, "evenodd");
      c.restore();
    }
    c.save();
    c.clip(own, "evenodd");
    const shine = c.createLinearGradient(-this.wide / 2, this.high / 2, this.wide / 2, -this.high / 2);
    shine.addColorStop(0, light);
    shine.addColorStop(1, face);
    c.fillStyle = shine;
    c.fillRect(-this.wide, -this.high, this.wide * 2, this.high * 2);
    this.#grain(c);
    this.#edge(c, own);
    c.restore();
    this.#line(c, own);
    this.#map.needsUpdate = true;
  }
  /** Draws what is in it by now. The paper under it is kept, so that this is quick. */
  draw(fit: Fit, all: In) {
    const { width, height } = this.#canvas;
    if (!this.#paper) {
      this.#paper = document.createElement("canvas");
      [this.#paper.width, this.#paper.height] = [width, height];
      this.#paper.getContext("2d")?.drawImage(this.#canvas, 0, 0);
    }
    const c = this.#pen();
    if (!c) return;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, width, height);
    c.drawImage(this.#paper, 0, 0);
    c.restore();
    const own = this.#path(this.#shape.rings);
    c.save();
    c.clip(own, "evenodd");
    fit.cells.forEach((cell, i) => {
      this.#cell(c, own, cell, i, all);
    });
    c.restore();
    this.#line(c, own);
    fit.cells.forEach((cell, i) => {
      if (!all.has(nameOf(i))) return;
      const [x, y] = this.at(cell.at);
      c.save();
      c.scale(1, -1);
      const size = fit.one === 1 ? 19 : 17;
      lettering(
        c,
        `${fit.one === 1 ? i + 1 : cell.many}`,
        [x, -y, size * 2.6, size * 2],
        size,
        SIGN,
        800,
        0.55,
      );
      c.restore();
    });
    this.#map.needsUpdate = true;
  }
  /** Paper isn't smooth: small fibres, always the same ones. */
  #grain(c: CanvasRenderingContext2D) {
    c.lineWidth = 0.7;
    let n = 7;
    const next = () => {
      n = (n * 16807) % 2147483647;
      return n / 2147483647;
    };
    const many = Math.min(900, (this.wide * this.high) / 45);
    for (let i = 0; i < many; i++) {
      const [x, y] = [(next() - 0.5) * this.wide, (next() - 0.5) * this.high];
      const way = next() * Math.PI;
      c.strokeStyle = i % 2 ? "rgba(120,78,34,.16)" : "rgba(255,255,255,.34)";
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(way) * 3.2, y + Math.sin(way) * 3.2);
      c.stroke();
    }
  }
  #cell(c: CanvasRenderingContext2D, own: Path2D, { corners, inner }: Cell, i: number, all: In) {
    const whole = all.has(nameOf(i));
    const area = this.#path([corners]);
    c.save();
    c.clip(area);
    c.fillStyle = colourOf(i);
    if (whole) c.fill(area);
    inner.forEach((q, j) => {
      if (!whole && !all.has(nameOf(i, j))) return;
      const p = this.#path([q]);
      if (!whole) c.fill(p);
      // Every second one is a little lighter.
      c.fillStyle = j % 2 ? "rgba(255,255,255,.10)" : "rgba(60,20,40,.05)";
      c.fill(p);
      c.fillStyle = colourOf(i);
      c.strokeStyle = LINE;
      c.globalAlpha = 0.75;
      c.lineWidth = 1;
      c.stroke(p);
      c.globalAlpha = 1;
    });
    if (whole) this.#edge(c, own);
    c.restore();
    if (!whole) return;
    c.strokeStyle = LINE;
    c.lineWidth = 2.4;
    c.stroke(area);
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.#map.dispose();
  }
}

/** One that flies: from when on, to which cell, and what is in when it has come. */
export interface Flight {
  at: number;
  cell: number;
  /** Which of the inner ones. -1: the whole cell. */
  inner: number;
}
/** How long one flies, in seconds. */
export const FLIES = 0.95;
/**
 * In which order they fly. Up to nine come one by one. Of tens the first ten come one by one too, so that one sees what a ten
 * is made of, and then ten come at a time.
 */
export function flightsOf({ one, cells }: Fit): Flight[] {
  const all: Flight[] = [];
  let at = 0;
  cells.forEach(({ inner }, i) => {
    if (one === 1) {
      all.push({ at, cell: i, inner: -1 });
      at += 0.55;
      return;
    }
    inner.forEach((_, j) => {
      all.push({ at: at + j * (i ? 0.045 : 0.2), cell: i, inner: j });
    });
    at += i ? 0.75 : inner.length * 0.2 + 0.5;
  });
  return all;
}

const POINTS = 60;
/** How many may be in the air at the same time. */
const SKY = 34;
/** The copies that fly. Each one goes from its own shape over into that of its cell, and its area stays what it is. */
export class Copies {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #from: Point[];
  readonly #area: number;
  readonly #goals = new Map<string, { to: Point[]; middle: Point; area: number }>();
  readonly #position: T.BufferAttribute;
  readonly #colour: T.BufferAttribute;
  readonly #index: T.BufferAttribute;

  /** `small` is what flies, and `sheet` with `fit` where to. */
  constructor(small: Shape, sheet: Sheet, large: Shape, fit: Fit) {
    const flat = (rings: readonly Point[][]) => {
      const ring = rings.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a), rings[0] ?? []);
      const middle = middleOf([ring]);
      const points = along(ring, POINTS).map(
        ([x, y]): Point => [(x - middle[0]) * sheet.scale, (y - middle[1]) * sheet.scale],
      );
      return { points, middle };
    };
    this.#from = flat(lighter(small)).points;
    this.#area = (areaIn(large.rings) * sheet.scale ** 2) / (fit.times + fit.over);
    const rings = lighter(large);
    fit.cells.forEach((cell, i) => {
      const own = within(rings, cell.corners);
      const add = (name: string, parts: readonly Point[][], many: number) => {
        if (!parts.length) return;
        const { points, middle } = flat(parts);
        this.#goals.set(name, { to: points, middle: sheet.at(middle), area: this.#area * many });
      };
      if (!cell.inner.length) add(nameOf(i), own, 1);
      cell.inner.forEach((q, j) => {
        add(nameOf(i, j), within(own, q), fit.one / 10);
      });
    });
    const g = new T.BufferGeometry();
    const attribute = (wide: number) =>
      new T.BufferAttribute(new Float32Array(SKY * 2 * POINTS * wide), wide).setUsage(T.DynamicDrawUsage);
    this.#position = attribute(3);
    this.#colour = attribute(3);
    this.#index = new T.BufferAttribute(new Uint16Array(SKY * 2 * (POINTS - 2) * 3), 1);
    this.#index.setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", this.#position);
    g.setAttribute("colour", this.#colour);
    g.setIndex(this.#index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        depthTest: false,
        transparent: true,
        vertexShader:
          "attribute vec3 colour;varying vec3 c;void main(){c=colour;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
  }
  /** `time` is counted from the first one, and `start` is where they come from, in steps from the middle of the sheet. */
  fly(flights: readonly Flight[], time: number, start: Point) {
    let [n, m] = [0, 0];
    const put = (ring: readonly Point[], faces: readonly number[][], colour: T.Color, [dx, dy]: Point) => {
      const first = n;
      for (const [x, y] of ring) {
        this.#position.setXYZ(n, x + dx, y + dy, 0);
        this.#colour.setXYZ(n++, colour.r, colour.g, colour.b);
      }
      for (const i of faces.flat()) this.#index.setX(m++, first + i);
    };
    let up = 0;
    for (const f of flights) {
      const t = Math.min(1, (time - f.at) / FLIES);
      const goal = this.#goals.get(nameOf(f.cell, f.inner));
      if (t <= 0 || !goal || up++ >= SKY) continue;
      const go = T.MathUtils.smootherstep(t, 0, 1);
      // First it flies as it is, and only over its place it becomes what fits there.
      const turn = T.MathUtils.smoothstep(t, 0.42, 0.96);
      const ring = this.#from.map(([x, y], i): Point => {
        const [p, q] = goal.to[i] ?? [x, y];
        return [x + (p - x) * turn, y + (q - y) * turn];
      });
      const k = Math.sqrt(goal.area / (Math.abs(areaOf(ring)) || 1)) * (1 + 0.16 * Math.sin(t * Math.PI));
      // Ten that come together fly beside each other, like birds.
      const aside = f.inner < 0 ? 0 : ((f.inner % 5) - 2) * 15;
      const bow = Math.sin(go * Math.PI);
      const at: Point = [
        start[0] + (goal.middle[0] - start[0]) * go + aside * bow,
        start[1] + (goal.middle[1] - start[1]) * go + (34 - aside * 0.5) * bow,
      ];
      const own = ring.map(([x, y]): Point => [x * k, y * k]);
      const face = plainly(SMALL.face).lerp(plainly(colourOf(f.cell)), T.MathUtils.smoothstep(t, 0.3, 0.9));
      const deep = Math.min(4, 1 + Math.sqrt(goal.area) * 0.05);
      const faces = T.ShapeUtils.triangulateShape(
        own.map(([x, y]) => new T.Vector2(x, y)),
        [],
      );
      put(own, faces, face.clone().multiplyScalar(0.48), [at[0] + deep * 0.3, at[1] - deep]);
      put(own, faces, face, at);
    }
    this.mesh.visible = m > 0;
    this.mesh.geometry.setDrawRange(0, m);
    for (const a of [this.#position, this.#colour, this.#index]) a.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const plainly = (colour: string) => new T.Color().setStyle(colour, T.LinearSRGBColorSpace);
