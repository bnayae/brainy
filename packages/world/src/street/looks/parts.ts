import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";
import type { Point } from "../scenery";
import { SUN } from "../sun";

// Tools for building a roof or a statue out of flat faces. The looks put them together.

/** How wide the frame around a triangle is, how deep a roof goes, and how thick a statue is. */
export const EDGE = 0.17;
export const ROOF = -4.5;
export const STATUE = -0.62;

/** The opening inside a triangle, and the frame around it. */
export const around = (p: readonly Point[]) => ({
  inset: grow(p, -Math.min(0.34, inner(p) * 0.36)),
  outer: grow(p, EDGE),
});

/** The shape, pushed out on every side by `by`. A triangle stays the same triangle, only bigger. */
export function grow(p: readonly Point[], by: number): Point[] {
  const turn = area(p) > 0 ? 1 : -1;
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length] as Point;
    const b = p[(i + 1) % p.length] as Point;
    const u = unit(q, a);
    const v = unit(q, b);
    const sin = (u[0] * v[1] - u[1] * v[0]) * turn;
    const k = by / Math.max(0.08, Math.abs(sin));
    return [q[0] - (u[0] + v[0]) * k, q[1] - (u[1] + v[1]) * k];
  });
}
const unit = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
const area = (p: readonly Point[]) =>
  p.reduce((s, q, i) => {
    const n = p[(i + 1) % p.length] as Point;
    return s + q[0] * n[1] - n[0] * q[1];
  }, 0) / 2;

/** Collects flat faces with their colour, and paints the sun on them once. */
export class Faces {
  xyz: number[] = [];
  rgb: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[] | null, color: Color, glow = false) {
    const pa = new Vector3(...(a as [number, number, number]));
    const n = new Vector3(...(b as [number, number, number]))
      .sub(pa)
      .cross(new Vector3(...(c as [number, number, number])).sub(pa))
      .normalize();
    const shade = glow ? 1 : 0.5 + 0.12 * n.y + 0.62 * Math.max(0, n.dot(SUN));
    for (const q of d ? [a, b, c, a, c, d] : [a, b, c]) {
      this.xyz.push(...q);
      this.rgb.push(color.r * shade, color.g * shade, color.b * shade);
    }
  }
  /** An outline on the wall, pulled from z0 (back) to z1 (front). */
  prism(p: readonly Point[], z0: number, z1: number, color: Color, glow = false) {
    const q = area(p) > 0 ? p : [...p].reverse();
    const at = (i: number, z: number) => [...(q[i % q.length] as Point), z];
    this.quad(at(0, z1), at(1, z1), at(2, z1), null, color, glow);
    for (let i = 0; i < q.length; i++)
      this.quad(at(i, z0), at(i + 1, z0), at(i + 1, z1), at(i, z1), color, glow);
  }
  /** A frame between two outlines of the same shape. */
  frame(
    inner: readonly Point[],
    outer: readonly Point[],
    z0: number,
    z1: number,
    color: Color,
    glow = false,
  ) {
    const flip = area(inner) < 0;
    const [i, o] = flip ? [[...inner].reverse(), [...outer].reverse()] : [inner, outer];
    for (let k = 0; k < i.length; k++) {
      const a = i[k] as Point;
      const b = i[(k + 1) % i.length] as Point;
      const c = o[(k + 1) % o.length] as Point;
      const d = o[k] as Point;
      this.quad([...d, z1], [...c, z1], [...b, z1], [...a, z1], color, glow);
      this.quad([...d, z0], [...c, z0], [...c, z1], [...d, z1], color, glow);
      this.quad([...b, z0], [...a, z0], [...a, z1], [...b, z1], color, glow);
    }
  }
  /** A flat line of light between two outlines. */
  shine(into: readonly Point[], out: readonly Point[], z: number, color: string) {
    const c = new Color(color);
    into.forEach((a, i) => {
      const n = (i + 1) % into.length;
      const [b, d, e] = [into[n], out[n], out[i]] as [Point, Point, Point];
      this.quad([...a, z], [...b, z], [...d, z], [...e, z], c, true);
    });
  }
  /** A stroke of ink between two points, turned to the street. */
  line(a: Point, b: Point, z: number, w: number, color: Color) {
    const [x, y] = unit(a, b);
    const n: Point = [(-y * w) / 2, (x * w) / 2];
    const e: Point = [(x * w) / 2, (y * w) / 2];
    this.quad(
      [a[0] - n[0] - e[0], a[1] - n[1] - e[1], z],
      [b[0] - n[0] + e[0], b[1] - n[1] + e[1], z],
      [b[0] + n[0] + e[0], b[1] + n[1] + e[1], z],
      [a[0] + n[0] - e[0], a[1] + n[1] - e[1], z],
      color,
      true,
    );
  }
  group(): Group {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.xyz), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.rgb), 3));
    return new Group().add(new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
  }
}

/** The sides of a roof that go up: they are covered all the way to the back. `seams` are the places of the lines across. */
export function slopes(outer: readonly Point[]) {
  const o = area(outer) > 0 ? outer : [...outer].reverse();
  return o.flatMap((a, i) => {
    const b = o[(i + 1) % o.length] as Point;
    if (Math.abs(a[1] - b[1]) < 0.02) return [];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.round(long / 0.45));
    const out: Point = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
    /** A point along the side, and `up` metres above it. */
    const at = (t: number, up: number): Point => [
      a[0] + (b[0] - a[0]) * t + out[0] * up,
      a[1] + (b[1] - a[1]) * t + out[1] * up,
    ];
    return [{ a, b, long, at, seams: Array.from({ length: n - 1 }, (_, k) => (k + 1) / n) }];
  });
}
/** The radius of the circle that fits inside. */
export const inner = (p: readonly Point[]) =>
  (2 * Math.abs(area(p))) /
  p.reduce((s, q, i) => {
    const n = p[(i + 1) % 3] as Point;
    return s + Math.hypot(n[0] - q[0], n[1] - q[1]);
  }, 0);
