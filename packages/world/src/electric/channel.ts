import * as T from "three";

type Point = readonly [number, number, number];
/** How wide it is, and the iron rim on both sides of it, in metres. */
const WIDE = 0.34;
const RIM = 0.035;
const DARK = "#14121b";
const IRON = "#4b4658";
const INK = "#0b0a10";

/** The shallow channel in the stone that the wires lie in. It is only as long as the way of this very circuit. */
export function channel(points: readonly Point[]): T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> {
  const at: number[] = [];
  const tint: number[] = [];
  const strip = (from: number, to: number, high: number, colour: string) => {
    const { r, g, b } = new T.Color(colour);
    // What lies flat on the ground. Where it goes down a kerb nothing is drawn.
    const flat = points.filter((p, i) => {
      const q = points[i - 1];
      return !q || Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.02 || p[1] !== q[1];
    });
    const sides = flat.map((p, i) => {
      const [a, b2] = [flat[i - 1] ?? p, flat[i + 1] ?? p];
      const way = (q: Point, w: Point) => {
        const [dx, dz] = [w[0] - q[0], w[2] - q[2]];
        const far = Math.hypot(dx, dz) || 1;
        return far < 0.02 ? null : ([-dz / far, dx / far] as const);
      };
      const [m, n] = [way(a, p) ?? way(p, b2), way(p, b2) ?? way(a, p)];
      if (!m || !n) return [0, 0] as const;
      // At a corner it is a little wider, so that it stays as wide on both sides of it.
      const k = 1 + m[0] * n[0] + m[1] * n[1];
      return [(m[0] + n[0]) / k, (m[1] + n[1]) / k] as const;
    });
    for (let i = 1; i < flat.length; i++) {
      const [p, q] = [flat[i - 1] as Point, flat[i] as Point];
      if (Math.abs(p[1] - q[1]) > 0.02) continue;
      const [m, n] = [sides[i - 1] as readonly [number, number], sides[i] as readonly [number, number]];
      const corner = (c: Point, s: readonly [number, number], by: number) => [
        c[0] + s[0] * by,
        c[1] - 0.03 + high,
        c[2] + s[1] * by,
      ];
      const [A, B, C, D] = [corner(p, m, from), corner(p, m, to), corner(q, n, to), corner(q, n, from)];
      for (const v of [A, B, C, A, C, D]) {
        at.push(...(v as [number, number, number]));
        tint.push(r, g, b);
      }
    }
  };
  const half = WIDE / 2;
  strip(-half - 0.014, half + 0.014, 0.006, INK);
  strip(-half, half, 0.009, IRON);
  strip(-half + RIM - 0.01, half - RIM + 0.01, 0.012, INK);
  strip(-half + RIM, half - RIM, 0.015, DARK);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  const mesh = new T.Mesh(
    g,
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
