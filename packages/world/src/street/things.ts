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
import type { Look } from "./quality";
import { SUN } from "./sun";

export type Point = [x: number, y: number];
/** A triangle that stands in the street: the front of a roof, or a statue. Points in metres, around its place. */
export interface Thing {
  stand: "roof" | "statue";
  points: [Point, Point, Point];
}
export type Mark = "right" | "wrong" | "picked" | null;

/** Where each thing stands: the middle of its base, its width, and where the explorer stops in front of it. */
export const places = {
  roof: [
    { x: -6.6, y: 3.47, z: -6.62, width: 4 },
    { x: 0, y: 3.47, z: -6.62, width: 3.6 },
    { x: 7, y: 3.47, z: -6.62, width: 6.4 },
  ],
  statue: [
    { x: 23.5, y: 0.86, z: -4.3, width: 3.4 },
    { x: 30, y: 0.86, z: -4.3, width: 3.4 },
    { x: 36.5, y: 0.86, z: -4.3, width: 3.4 },
  ],
} as const;

/** What stands in the street when nothing is asked about it. */
export const resting: Record<Thing["stand"], Thing[]> = {
  roof: [
    {
      stand: "roof",
      points: [
        [-2, 0],
        [2, 0],
        [-2, 2.8],
      ],
    },
    {
      stand: "roof",
      points: [
        [-1.8, 0],
        [1.8, 0],
        [0, 2.9],
      ],
    },
    {
      stand: "roof",
      points: [
        [-3.2, 0],
        [3.2, 0],
        [0.4, 1.75],
      ],
    },
  ],
  statue: [
    {
      stand: "statue",
      points: [
        [-0.4, 0],
        [1.5, 2.3],
        [-1.5, 2.9],
      ],
    },
    {
      stand: "statue",
      points: [
        [-1.6, 0],
        [1.6, 0],
        [0, 2.9],
      ],
    },
    {
      stand: "statue",
      points: [
        [0.3, 0],
        [1.6, 2.6],
        [-1.6, 1.1],
      ],
    },
  ],
};

const paints = ["#2f6be0", "#f0502c", "#7a3fe0"];
const EDGE = 0.17;

/** The triangle, pushed out on every side by `by`. It stays the same triangle, only bigger. */
export function grow(p: readonly Point[], by: number): Point[] {
  const turn = area(p) > 0 ? 1 : -1;
  return p.map((q, i) => {
    const a = p[(i + 2) % 3] as Point;
    const b = p[(i + 1) % 3] as Point;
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
class Faces {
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
  mesh(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.xyz), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.rgb), 3));
    return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  }
}

/** Builds one roof or statue. `index` picks its paint and its house. */
export function build(thing: Thing, index: number, look: Look, mark: Mark): Group {
  const place = places[thing.stand][index] as (typeof places)["roof"][number];
  const group = new Group();
  group.position.set(place.x, place.y, place.z);
  const f = new Faces();
  const ink = new Color("#111111");
  const sketch = look === "sketch";
  const paint = new Color(sketch ? "#ffffff" : (paints[index] as string));
  const p = thing.points;
  const inset = grow(p, -Math.min(0.34, inner(p) * 0.36));
  const outer = grow(p, EDGE);
  const wall = new Color(sketch ? "#ffffff" : "#f6f1e6");
  const pane = new Color(sketch ? "#ffffff" : mark === "right" ? "#ffe38a" : "#5d7484");
  const glow = new Color(sketch ? "#ffffff" : mark === "right" ? "#ffe11f" : "#fff1cf");
  if (thing.stand === "roof") {
    const depth = -4.5;
    f.prism(p, -0.5, 0, wall);
    f.prism(inset, -0.4, 0.02, pane, true);
    f.frame(p, outer, -0.3, 0.16, paint);
    if (!sketch) f.frame(p, grow(p, 0.045), 0, 0.175, glow, true);
    // The two sides that go up are covered all the way to the back, with seams across.
    const o = area(outer) > 0 ? outer : [...outer].reverse();
    for (let i = 0; i < 3; i++) {
      const a = o[i] as Point;
      const b = o[(i + 1) % 3] as Point;
      if (Math.abs(a[1] - b[1]) < 0.02) continue;
      f.quad([...a, depth], [...b, depth], [...b, 0.16], [...a, 0.16], paint, sketch);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(2, Math.round(long / 0.45));
      const out: Point = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
      for (let k = 1; k < n; k++) {
        const at = (t: number, up: number): Point => [
          a[0] + (b[0] - a[0]) * t + out[0] * up,
          a[1] + (b[1] - a[1]) * t + out[1] * up,
        ];
        const t = k / n;
        const w = (sketch ? 0.018 : 0.028) / long;
        if (sketch) {
          f.quad(
            [...at(t - w, 0.02), depth],
            [...at(t + w, 0.02), depth],
            [...at(t + w, 0.02), 0.16],
            [...at(t - w, 0.02), 0.16],
            ink,
            true,
          );
          continue;
        }
        f.prism([at(t - w, 0), at(t + w, 0), at(t + w, 0.07), at(t - w, 0.07)], depth, 0.16, paint);
        f.quad(
          [...at(t - w, 0.07), 0.16],
          [...at(t - w, 0), 0.16],
          [...at(t + w, 0), 0.16],
          [...at(t + w, 0.07), 0.16],
          paint,
        );
      }
    }
  } else {
    const back = -0.62;
    f.prism(outer, back, 0, paint, sketch);
    f.prism(p, back, 0.03, sketch ? wall : paint.clone().lerp(new Color("#ffffff"), 0.16));
    f.prism(inset, back, 0.05, pane, true);
    if (!sketch)
      f.frame(p, grow(p, 0.05), 0, 0.06, new Color(mark === "right" ? "#ffe11f" : "#35f0ff"), true);
  }
  if (sketch) {
    // The edges that go into the depth, and the far end.
    const back = thing.stand === "roof" ? -4.5 : -0.62;
    for (let i = 0; i < 3; i++) {
      const [x, y] = outer[i] as Point;
      const r = 0.03;
      f.prism(
        [
          [x - r, y - r],
          [x + r, y - r],
          [x + r, y + r],
          [x - r, y + r],
        ],
        back,
        0.2,
        ink,
        true,
      );
      f.line(outer[i] as Point, outer[(i + 1) % 3] as Point, back, 0.08, ink);
    }
    const w = mark === "right" ? 0.13 : 0.065;
    for (const [shape, z, wide] of [
      [outer, 0.2, w],
      [p, 0.2, w * 0.7],
      [inset, 0.2, w * 0.6],
    ] as const)
      for (let i = 0; i < 3; i++) f.line(shape[i] as Point, shape[(i + 1) % 3] as Point, z, wide, ink);
    if (mark === "right")
      for (let k = 1; k < 9; k++) {
        const [a, b, c] = inset as [Point, Point, Point];
        const along = (s: Point, e: Point): Point => [
          s[0] + ((e[0] - s[0]) * k) / 9,
          s[1] + ((e[1] - s[1]) * k) / 9,
        ];
        f.line(along(a, b), along(a, c), 0.19, 0.035, ink);
      }
  }
  group.add(f.mesh());
  return group;
}
/** The radius of the circle that fits inside. */
const inner = (p: readonly Point[]) =>
  (2 * Math.abs(area(p))) /
  p.reduce((s, q, i) => {
    const n = p[(i + 1) % 3] as Point;
    return s + Math.hypot(n[0] - q[0], n[1] - q[1]);
  }, 0);

export function disposeGroup(g: Group) {
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
}
