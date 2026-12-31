import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MultiplyBlending,
  type Vector3,
} from "three";
import type { Point } from "../scenery";
import type { Model } from "./look";
import { Faces, grow, inner, ROOF, STATUE, slopes } from "./parts";

// Roofs and statues in the paint of the geometry area. The shape is built anew for every triangle, so a frame is
// equally wide on all of its sides and no corner is bent. The tin, the glass and the marble come from the painting.

/** The painting is counted in the pixels of assets/geometry/homes.webp. */
const [WIDE, HIGH] = [1400, 1838];
type Px = readonly [number, number];
type Three = readonly [Px, Px, Px];

/** A bar in the painting: its outer edge from one end to the other, and how wide it is towards the inside. */
interface Bar {
  from: Px;
  to: Px;
  wide: number;
}
interface Tin {
  bar: Bar;
  /** The covering of the roof: left, top, right and bottom. The left is the front. */
  cover: readonly [number, number, number, number];
  wall: Px;
  glass: Three;
}
const roofs: readonly Tin[] = [
  {
    bar: { from: [52, 877], to: [383, 1117], wide: 20 },
    cover: [38, 114, 407, 370],
    wall: [216, 1112],
    glass: [
      [97, 966],
      [97, 1091],
      [270, 1091],
    ],
  },
  {
    bar: { from: [601, 871], to: [750, 1125], wide: 20 },
    cover: [475, 108, 844, 372],
    wall: [560, 1112],
    glass: [
      [589, 956],
      [507, 1091],
      [670, 1091],
    ],
  },
  {
    bar: { from: [797, 1113], to: [1113, 979], wide: 20 },
    cover: [912, 216, 1282, 372],
    wall: [1000, 1115],
    glass: [
      [1103, 1038],
      [935, 1104],
      [1215, 1104],
    ],
  },
];
/** Each one in another colour than what stands behind it: the pyramid, the trees and the ring. */
const statues: readonly { bar: Bar; marble: Three }[] = [
  {
    bar: { from: [771, 1740], to: [534, 1536], wide: -23 },
    marble: [
      [563, 1588],
      [563, 1714],
      [710, 1714],
    ],
  },
  {
    bar: { from: [358, 1709], to: [215, 1520], wide: -23 },
    marble: [
      [221, 1574],
      [163, 1706],
      [309, 1687],
    ],
  },
  {
    bar: { from: [894, 1669], to: [1176, 1741], wide: -21 },
    marble: [
      [1056, 1620],
      [950, 1667],
      [1124, 1711],
    ],
  },
];
/** The dark metal around a window, and a window with a light behind it. */
const METAL: Px = [200, 1097];
const LIT: Three = [
  [285, 1252],
  [275, 1284],
  [296, 1284],
];
/** The top of a stand, half as wide and as deep as it is. In the painting the old statues still throw their colour on it. */
const STAND = { x: 1.3, z: 0.8, px: [1000, 1747] as Px };
const YELLOW = "#ffe11f";

const mix = (a: Px, b: Px, t: number): Px => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** A place on a bar: `t` along it and `s` from its outer edge to its inner one. */
const on = ({ from, to, wide }: Bar, t: number, s: number): Px => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(x, y);
  // The ends of a bar belong to its neighbours.
  const [a, b] = mix(from, to, 0.13 + 0.74 * t);
  const k = (wide * (0.06 + 0.88 * s)) / long;
  return [a - y * k, b + x * k];
};

type Corner = readonly [at: readonly [number, number, number], px: Px, shade?: number];
/** Collects flat faces with their place in the painting. */
class Cover {
  #xyz: number[] = [];
  #uv: number[] = [];
  #shade: number[] = [];
  face(...corners: Corner[]) {
    for (let i = 2; i < corners.length; i++)
      for (const c of [corners[0], corners[i - 1], corners[i]] as Corner[]) {
        const [at, [x, y], shade = 1] = c;
        this.#xyz.push(...at);
        this.#uv.push(x / WIDE, 1 - y / HIGH);
        this.#shade.push(shade);
      }
  }
  /** The bars around a shape, between an outer and an inner outline, from z0 at the back to z1. */
  bars(out: readonly Point[], into: readonly Point[], z0: number, z1: number, inside: number, bar: Bar) {
    out.forEach((a, i) => {
      const n = (i + 1) % out.length;
      const [b, c, d] = [out[n], into[n], into[i]] as [Point, Point, Point];
      const [x, y] = [b[0] - a[0], b[1] - a[1]];
      const along = (p: Point) => ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y);
      const at = (p: Point, z: number, s: number): Corner => [[...p, z], on(bar, along(p), s)];
      this.face(at(a, z1, 0), at(b, z1, 0), at(c, z1, 1), at(d, z1, 1));
      this.face(at(a, z0, 0.35), at(b, z0, 0.35), at(b, z1, 0.2), at(a, z1, 0.2));
      this.face(at(d, z1, 0.97), at(c, z1, 0.97), at(c, inside, 0.99), at(d, inside, 0.99));
    });
  }
  /** One colour between two outlines, darker or lighter towards the inside. */
  ring(out: readonly Point[], into: readonly Point[], z: number, px: Px, from = 1, to = 1) {
    out.forEach((a, i) => {
      const n = (i + 1) % out.length;
      const [b, c, d] = [out[n], into[n], into[i]] as [Point, Point, Point];
      this.face([[...a, z], px, from], [[...b, z], px, from], [[...c, z], px, to], [[...d, z], px, to]);
    });
  }
  /** A triangle of the painting laid on a triangle: the highest corner on the highest one, and the left on the left. */
  pane(p: readonly Point[], z: number, px: Three) {
    const top = [...p].sort((a, b) => b[1] - a[1])[0] as Point;
    const [left, right] = p.filter((q) => q !== top).sort((a, b) => a[0] - b[0]) as [Point, Point];
    this.face([[...top, z], px[0]], [[...left, z], px[1]], [[...right, z], px[2]]);
  }
  mesh(cover?: Material) {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.#xyz, 3));
    g.setAttribute("uv", new Float32BufferAttribute(this.#uv, 2));
    g.setAttribute("shade", new Float32BufferAttribute(this.#shade, 1));
    const m = new Mesh(g, cover ?? new MeshBasicMaterial());
    m.userData.shared = !!cover;
    return m;
  }
}
/** The black line that everything in the paintings has around it. */
function ink(g: Group, p: readonly Point[], z: number) {
  const f = new Faces();
  f.shine(p, grow(p, 0.045), z, "#231a24");
  g.add(...f.group().children);
}
/** Around the shape of the right answer runs a line of light. */
function glow(g: Group, p: readonly Point[], z: number) {
  const f = new Faces();
  f.shine(p, grow(p, 0.06), z, YELLOW);
  g.add(...f.group().children);
}

export const roof: Model = (p, index, mark, cover) => {
  const c = new Cover();
  const tin = roofs[index % roofs.length] as Tin;
  const outer = grow(p, 0.2);
  const wall = Math.min(0.34, inner(p) * 0.36);
  const window = grow(p, -wall);
  const pane = grow(p, -wall * 1.2);
  c.bars(outer, p, -0.3, 0.16, 0, tin.bar);
  c.ring(p, grow(p, -wall * 0.4), 0, tin.wall, 0, 1);
  c.ring(grow(p, -wall * 0.4), window, 0, tin.wall);
  c.ring(window, pane, 0.03, METAL);
  c.pane(pane, 0.015, mark === "right" ? LIT : tin.glass);
  const [x0, y0, x1, y1] = tin.cover;
  for (const { a, b, long, at, seams } of slopes(outer)) {
    // Rows of tin, from the wall up to the top.
    const row = (t: number) => y1 + (y0 - y1) * (a[1] < b[1] ? t : 1 - t);
    c.face(
      [
        [...a, ROOF],
        [x1, row(0)],
      ],
      [
        [...b, ROOF],
        [x1, row(1)],
      ],
      [
        [...b, 0.16],
        [x0, row(1)],
      ],
      [
        [...a, 0.16],
        [x0, row(0)],
      ],
    );
    const w = 0.03 / long;
    for (const t of seams) {
      const px: Px = on(tin.bar, t, 0.1);
      const [l, m, n, o] = [at(t - w, 0), at(t - w, 0.06), at(t + w, 0.06), at(t + w, 0)] as Point[] as [
        Point,
        Point,
        Point,
        Point,
      ];
      c.face([[...l, 0.16], px], [[...m, 0.16], px], [[...n, 0.16], px], [[...o, 0.16], px]);
      for (const [q, r] of [
        [l, m],
        [m, n],
        [n, o],
      ] as const)
        c.face([[...q, 0.16], px], [[...r, 0.16], px], [[...r, ROOF], px], [[...q, ROOF], px]);
    }
  }
  const g = new Group().add(c.mesh(cover));
  ink(g, outer, 0.165);
  if (mark === "right") glow(g, p, 0.175);
  return g;
};

/** `ground`: how far below its place the ground is. `sun`: towards the sun, for the shadow of the statue on it. */
export const statue =
  (ground: number, sun: Vector3): Model =>
  (p, index, mark, cover) => {
    const c = new Cover();
    const paint = statues[index % statues.length] as (typeof statues)[number];
    const into = grow(p, -Math.min(0.28, inner(p) * 0.3));
    c.bars(p, into, STATUE, 0.03, -0.04, paint.bar);
    c.face(
      ...(
        [
          [-1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ] as const
      ).map(([x, z]): Corner => [[x * STAND.x, 0.004, z * STAND.z], STAND.px]),
    );
    c.pane(into, -0.04, mark === "right" ? LIT : paint.marble);
    const g = new Group().add(c.mesh(cover));
    ink(g, p, 0.025);
    ink(g, into, 0.032);
    if (mark === "right") glow(g, p, 0.06);
    g.add(shadow(p, ground, sun));
    return g;
  };

/** The shape of a thing, laid on the ground away from the sun, with a soft edge. */
function shadow(p: readonly Point[], ground: number, sun: Vector3) {
  const flat = [0, STATUE].flatMap((z) =>
    p.map(([x, y]): Point => {
      const t = (y - ground) / sun.y;
      return [x - sun.x * t, z - sun.z * t];
    }),
  );
  const line = hull(flat);
  const [out, into] = [grow(line, 0.07), grow(line, -0.07)];
  const [xyz, rgb]: [number[], number[]] = [[], []];
  const put = ([x, z]: Point, k: number) => {
    xyz.push(x, 0, z);
    // What is left of the sunlight.
    rgb.push(1 - 0.31 * k, 1 - 0.27 * k, 1 - 0.02 * k);
  };
  into.forEach((a, i) => {
    const n = (i + 1) % into.length;
    const [b, d, e] = [into[n], out[i], out[n]] as [Point, Point, Point];
    if (i > 0 && n > 0) for (const q of [into[0] as Point, a, b]) put(q, 1);
    for (const [q, k] of [
      [a, 1],
      [d, 0],
      [e, 0],
      [a, 1],
      [e, 0],
      [b, 1],
    ] as [Point, number][])
      put(q, k);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new Float32BufferAttribute(rgb, 3));
  const m = new Mesh(
    g,
    new MeshBasicMaterial({
      vertexColors: true,
      blending: MultiplyBlending,
      premultipliedAlpha: true,
      transparent: true,
      depthWrite: false,
      side: 2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  m.position.y = ground + 0.012;
  m.userData.ground = m.position.y;
  return m;
}
/** The outline around points, without the ones inside. */
function hull(points: Point[]): Point[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (all: Point[]) => {
    const h: Point[] = [];
    for (const q of all) {
      for (let a = h.at(-2), b = h.at(-1); a && b; a = h.at(-2), b = h.at(-1)) {
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 1e-6) break;
        h.pop();
      }
      h.push(q);
    }
    return h.slice(0, -1);
  };
  return [...half(p), ...half([...p].reverse())];
}
