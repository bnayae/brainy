import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector4,
} from "three";
import type { Point } from "./scenery";

/**
 * The paint on the ground of a street. The light and the wear come from the map of the ground, and the edges are counted
 * here, so they are sharp right in front of the camera too, where a point of the map is as big as a coin.
 * Seen from above, in metres: x to the right and y away from us, as in the model (packages/world/model).
 */
export interface CourtShapes {
  /** Each shape is painted once more towards us, turned over the line y = `ends`. */
  shapes: readonly { ends: number; points: readonly (readonly number[])[] }[];
  circles: readonly { at: readonly number[]; radius: number; ends: number }[];
  /** How wide the line of a circle is. */
  line: number;
}
/** The rectangle of the street that the map of the ground covers. */
export interface GroundMap {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface CourtPaint {
  /** Drawn with ink on paper: only the lines. */
  inked: boolean;
  line: string;
}

const EDGES = 5;
/** Neighbours reach a little over their edge, so no crack is left between them. */
const OVER = 0.02;

const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

/** The shapes and their turned copies. Two halves that meet along the line become one. */
export function painted({ shapes }: Pick<CourtShapes, "shapes">): Point[][] {
  return shapes.flatMap(({ ends, points }) => {
    const p = points.map(([x, y]) => [x, y] as Point);
    const over = p.map(([x, y]): Point => [x, 2 * ends - y]).reverse();
    const met = p.filter((a) => over.some((b) => same(a, b)));
    if (met.length < 2) return [p, over];
    // Start right after the meeting line, go around, and come back over the other half.
    const last = p.findIndex((a, i) => met.includes(a) && !met.includes(p[(i + 1) % p.length] as Point));
    const around = p.map((_, i) => p[(last + i) % p.length] as Point);
    const back = around
      .slice(1, around.length - 1)
      .reverse()
      .map(([x, y]): Point => [x, 2 * ends - y]);
    return [[...around, ...back]];
  });
}

const vertex = /* glsl */ `
attribute vec4 far, normal01, normal23;
attribute vec3 last;
varying vec2 vAt;
varying vec4 vFar;
varying float vLast;
flat varying vec4 v01, v23;
flat varying vec2 v4;
void main() {
  vAt = position.xy;
  vFar = far;
  vLast = last.x;
  v01 = normal01;
  v23 = normal23;
  v4 = last.yz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const noise = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}`;
/** Small stones and wear, that are only seen up close. Every ground gets it, so paint and asphalt are of one kind. */
export const grain = /* glsl */ `
${noise}
float grain(vec2 at) {
  float px = max(fwidth(at.x), fwidth(at.y));
  float fine = (noise(at * 62.0) - 0.5) * smoothstep(0.02, 0.006, px);
  float rough = (noise(at * 17.0) - 0.5) * smoothstep(0.07, 0.02, px);
  return 1.0 + fine * 0.13 + rough * 0.07;
}`;
const fragment = /* glsl */ `
#include <common>
${grain}
uniform sampler2D map;
uniform vec4 plan;
uniform float inked, texel;
uniform vec3 line;
varying vec2 vAt;
varying vec4 vFar;
varying float vLast;
flat varying vec4 v01, v23;
flat varying vec2 v4;
void main() {
  float d = min(min(min(vFar.x, vFar.y), min(vFar.z, vFar.w)), vLast);
  float px = max(length(vec2(dFdx(vAt.x), dFdy(vAt.x))), length(vec2(dFdx(vAt.y), dFdy(vAt.y)))) * 0.6;
  if (inked > 0.5) {
    float w = 0.024 + 0.008 * noise(vAt * 3.0);
    float ink = smoothstep(w + px, w - px, abs(d)) * (0.78 + 0.22 * noise(vAt * 11.0));
    gl_FragColor = vec4(line, ink);
    return;
  }
  // The edge of a brush or of a tape: almost straight.
  d += (noise(vAt * 24.0) - 0.5) * 0.008;
  // The map is asked a step inside of the shape, where no other colour is mixed in.
  vec2 at = vAt;
  float m = max(texel * 3.0, 0.13);
  at += v01.xy * max(0.0, m - vFar.x) + v01.zw * max(0.0, m - vFar.y);
  at += v23.xy * max(0.0, m - vFar.z) + v23.zw * max(0.0, m - vFar.w) + v4 * max(0.0, m - vLast);
  vec3 c = texture2D(map, (at - plan.xy) / plan.zw).rgb * grain(vAt);
  gl_FragColor = vec4(c, smoothstep(-px, px, d + ${OVER.toFixed(3)} * 0.6));
  #include <colorspace_fragment>
}`;
const ringVertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ringFragment = /* glsl */ `
#include <common>
${grain}
uniform vec3 line;
uniform float inked, radius, wide;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float px = fwidth(r) * 0.7;
  float d = abs(r - radius) - wide * 0.5 + (noise(vAt * 24.0) - 0.5) * 0.007;
  float a = smoothstep(px, -px, d);
  a *= inked > 0.5 ? 0.85 + 0.15 * noise(vAt * 9.0) : 0.93 - 0.35 * smoothstep(0.55, 0.85, noise(vAt * 13.0));
  gl_FragColor = vec4(line * (inked > 0.5 ? 1.0 : grain(vAt)), a);
  #include <colorspace_fragment>
}`;

export class Court {
  readonly meshes: Mesh<BufferGeometry, ShaderMaterial>[];
  #map = { value: null as Texture | null };
  #texel = { value: 0.05 };
  #plan: GroundMap;

  constructor(court: CourtShapes, plan: GroundMap, paint: CourtPaint) {
    this.#plan = plan;
    const looks = {
      // The shapes are drawn as they are listed, whichever way each one goes around.
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    };
    const inked = { value: paint.inked ? 1 : 0 };
    const line = { value: new Color(paint.line) };
    const ground = new Mesh(
      shape(painted(court)),
      new ShaderMaterial({
        ...looks,
        uniforms: {
          map: this.#map,
          texel: this.#texel,
          plan: { value: new Vector4(plan.x, plan.y, plan.width, plan.height) },
          inked,
          line,
        },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    );
    const rings = court.circles.flatMap(({ at, radius, ends }) =>
      [at[1] as number, 2 * ends - (at[1] as number)].map((y) => {
        const m = new Mesh(
          band(radius, court.line * 2),
          new ShaderMaterial({
            ...looks,
            polygonOffsetFactor: -1.5,
            polygonOffsetUnits: -2,
            uniforms: { inked, line, radius: { value: radius }, wide: { value: court.line } },
            vertexShader: ringVertex,
            fragmentShader: ringFragment,
          }),
        );
        m.position.set(at[0] as number, 0.009, -y);
        return m;
      }),
    );
    ground.position.y = 0.008;
    this.meshes = [ground, ...rings];
    this.meshes.forEach((m, i) => {
      m.rotation.x = -Math.PI / 2;
      // Over the ground, and under the circles where one stands.
      m.renderOrder = i ? 0.6 : 0.5;
      m.frustumCulled = false;
    });
  }
  /** The map of the ground, whenever another one is used. */
  dress(map: Texture | null) {
    this.#map.value = map;
    const image = map?.image as { width?: number } | undefined;
    if (image?.width) this.#texel.value = this.#plan.width / image.width;
  }
  dispose() {
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}

/** Every point knows how far it is from each edge of its shape, and which way is in. */
function shape(all: Point[][]) {
  const xyz: number[] = [];
  const far: number[] = [];
  const n01: number[] = [];
  const n23: number[] = [];
  const last: number[] = [];
  const index: number[] = [];
  for (const p of all) {
    if (p.length > EDGES) throw new Error(`A shape on the ground has at most ${EDGES} edges`);
    const turn = Math.sign(
      p.reduce((sum, [x, y], i) => {
        const [u, v] = p[(i + 1) % p.length] as Point;
        return sum + x * v - u * y;
      }, 0),
    );
    const edges = p.map((a, i) => {
      const b = p[(i + 1) % p.length] as Point;
      const n = new Vector2(-(b[1] - a[1]), b[0] - a[0]).normalize().multiplyScalar(turn);
      return { a, n };
    });
    const out = p.map((q, i): Point => {
      // Out along both of its edges.
      const { n: m } = edges[(i + p.length - 1) % p.length] as { n: Vector2 };
      const { n } = edges[i] as { n: Vector2 };
      const k = -OVER / (1 + m.dot(n));
      return [q[0] + (m.x + n.x) * k, q[1] + (m.y + n.y) * k];
    });
    const first = xyz.length / 3;
    for (const [x, y] of out) {
      const d = Array.from({ length: EDGES }, (_, i) => {
        const e = edges[i];
        return e ? (x - e.a[0]) * e.n.x + (y - e.a[1]) * e.n.y : 99;
      });
      const n = Array.from({ length: EDGES }, (_, i) => edges[i]?.n ?? new Vector2());
      xyz.push(x, y, 0);
      far.push(...d.slice(0, 4));
      n01.push(...n.slice(0, 2).flatMap((v) => [v.x, v.y]));
      n23.push(...n.slice(2, 4).flatMap((v) => [v.x, v.y]));
      last.push(d[4] as number, (n[4] as Vector2).x, (n[4] as Vector2).y);
    }
    for (let i = 1; i < p.length - 1; i++) index.push(first, first + i, first + i + 1);
  }
  const g = new BufferGeometry();
  const put = (name: string, from: number[], size: number) =>
    g.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
  put("position", xyz, 3);
  put("far", far, 4);
  put("normal01", n01, 4);
  put("normal23", n23, 4);
  put("last", last, 3);
  g.setIndex(index);
  return g;
}
function band(radius: number, wide: number) {
  const xyz: number[] = [];
  const index: number[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    // A straight piece cuts the corner, so the outer edge goes a little further.
    for (const r of [radius - wide, (radius + wide) / Math.cos(Math.PI / n)])
      xyz.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  g.setIndex(index);
  return g;
}
