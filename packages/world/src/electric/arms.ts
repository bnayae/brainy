import * as T from "three";
import { APART, ARM, HELD, HOOKS, WALL } from "./way";

const IRON = "#1c1925";
const EDGE = "#4a4559";
const CLAY = "#b7ae9f";
const SHADE = "#6c6672";
/** How thick the arm is, and how high the porcelain stands on it, in metres. */
const THICK = 0.075;
const HIGH = 0.1;

/** The iron brackets that hold the wires, with two bells of porcelain on each: one on the wall, and one on every post. */
export class Arms {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;

  constructor() {
    const at: number[] = [];
    const tint: number[] = [];
    const face = (points: readonly (readonly [number, number, number])[], colour: string) => {
      const { r, g, b } = new T.Color(colour);
      for (let i = 2; i < points.length; i++)
        for (const p of [points[0], points[i - 1], points[i]]) {
          at.push(...(p as [number, number, number]));
          tint.push(r, g, b);
        }
    };
    /** From one point to another: lighter above, as all iron here. */
    const bar = (a: readonly [number, number, number], b: readonly [number, number, number], w: number) => {
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const far = Math.hypot(dx, dz) || 1;
      const s = [(-dz / far) * (w / 2), (dx / far) * (w / 2)] as const;
      const corner = (p: typeof a, side: number, up: number) =>
        [p[0] + s[0] * side, p[1] + (up * w) / 2, p[2] + s[1] * side] as const;
      const four = (p: typeof a) => [corner(p, -1, -1), corner(p, 1, -1), corner(p, 1, 1), corner(p, -1, 1)];
      const [A, B] = [four(a), four(b)];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        face([A[i], A[j], B[j], B[i]] as never, i === 2 ? EDGE : IRON);
      }
      face(A, IRON);
      face(B, IRON);
    };
    const bell = (x: number, z: number) => {
      const rings = [
        [0.072, -HIGH, SHADE],
        [0.05, -HIGH * 0.55, CLAY],
        [0.066, -HIGH * 0.45, SHADE],
        [0.042, 0, CLAY],
        [0, 0.01, CLAY],
      ] as const;
      const n = 8;
      const point = (r: number, y: number, i: number) => {
        const t = (i / n) * 2 * Math.PI;
        return [x + r * Math.cos(t), ARM - 0.03 + y, z + r * Math.sin(t)] as const;
      };
      for (let k = 1; k < rings.length; k++) {
        const [a, b] = [rings[k - 1], rings[k]] as [(typeof rings)[number], (typeof rings)[number]];
        for (let i = 0; i < n; i++)
          face(
            [point(a[0], a[1], i), point(a[0], a[1], i + 1), point(b[0], b[1], i + 1), point(b[0], b[1], i)],
            a[2],
          );
      }
    };
    const y = ARM - 0.03 - HIGH - THICK / 2;
    for (const [a, b] of HELD) {
      const [dx, dz] = [(b.x - a.x) * 0.2, (b.z - a.z) * 0.2];
      bar([a.x - dx, y, a.z - dz], [b.x + dx, y, b.z + dz], THICK);
      const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
      for (const p of [a, b]) {
        bar([x, y - 0.34, z], [x + (p.x - x) * 0.85, y, z + (p.z - z) * 0.85], THICK * 0.55);
        bell(p.x, p.z);
      }
    }
    const [near, far] = HOOKS;
    const z = (near.z + far.z) / 2;
    bar([WALL.x, y, z], [far.x + 0.1, y, z], THICK);
    bar([WALL.x, y - 0.42, z], [far.x - APART * 0.6, y, z], THICK * 0.55);
    for (const p of HOOKS) {
      bar([p.x, y, z], [p.x, y, p.z], THICK * 0.8);
      bell(p.x, p.z);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
    this.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    this.mesh.frustumCulled = false;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
