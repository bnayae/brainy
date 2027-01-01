// The forms that the street of the body is made of. Each one has as few triangles as it can do with.
import * as T from "three";

export const V = (...a) => new T.Vector3(...a);
export { block, chance, framed, turned } from "../../src/ways/kit.ts";
/** From the space of a thing to the street: where it stands, its turn and how large it is. */
export const placed = (x, y, z, turn = 0, s = 1) =>
  new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, turn, 0)), V(s, s, s));
export const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
export const ball = (x, y, z, a, b = a, c = a, n = 12) =>
  new T.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.65))).scale(a, b, c).translate(x, y, z);
/** A shape that stands along y, laid from a to b. */
export const along = (g, a, b) =>
  g
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()))
    .translate(a.x, a.y, a.z);

/** A tube through points. `thick` may change along it, from 0 to 1. `flat`: how deep it is next to its width. */
export function tube(points, thick, steps = 12, round = 7, flat = 1) {
  const line = new T.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))));
  const { normals, binormals } = line.computeFrenetFrames(steps, false);
  const r = typeof thick === "function" ? thick : () => thick;
  const [at, index] = [[], []];
  for (let i = 0; i <= steps; i++) {
    const p = line.getPointAt(i / steps);
    for (let k = 0; k < round; k++) {
      const a = (k / round) * Math.PI * 2;
      const q = p
        .clone()
        .addScaledVector(normals[i], Math.cos(a) * r(i / steps))
        .addScaledVector(binormals[i], Math.sin(a) * r(i / steps) * flat);
      at.push(...q.toArray());
    }
  }
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < round; k++) {
      const [a, b] = [i * round + k, i * round + ((k + 1) % round)];
      index.push(a, b, a + round, b, b + round, a + round);
    }
  for (const [ring, way] of [
    [0, 1],
    [steps, -1],
  ]) {
    const mid = at.length / 3;
    at.push(...line.getPointAt(ring / steps).toArray());
    for (let k = 0; k < round; k++) {
      const [a, b] = [ring * round + k, ring * round + ((k + 1) % round)];
      index.push(mid, ...(way > 0 ? [b, a] : [a, b]));
    }
  }
  return shape(at, index);
}
export function shape(at, index) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** The outline of an opening with a round top. */
export function arch(w, h, n = 6) {
  const o = [
    [-w / 2, 0],
    [w / 2, 0],
  ];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    o.push([(w / 2) * Math.cos(a), h - w / 2 + (w / 2) * Math.sin(a)]);
  }
  return o;
}
/** A frame around an opening: its front, and its outer side as deep as `deep`. */
export function rim(outer, inner, deep) {
  const [at, index, n] = [[], [], outer.length];
  const put = (o, z) => o.map(([x, y]) => at.push(x, y, z) / 3 - 1);
  const [a, b, c, d] = [put(outer, deep), put(inner, deep), put(outer, deep), put(outer, 0)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    index.push(a[i], a[j], b[i], a[j], b[j], b[i], d[i], d[j], c[i], d[j], c[j], c[i]);
  }
  return shape(at, index);
}
export const sheet = (outline, z = 0) =>
  new T.ShapeGeometry(new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y)))).translate(0, 0, z);

/** An open hand on its wrist, with its palm to +z. Gives the lines of its nerves, from the wrist to each fingertip. */
export function hand(put) {
  const lines = [];
  const lay = (a, b, r, r2 = r) =>
    put(tube([a, a.map((v, i) => (v + b[i]) / 2 - (i === 2 ? 0.01 : 0)), b], (t) => r + (r2 - r) * t, 3, 9));
  put(
    tube(
      [
        [0, 0, 0],
        [0, 0.35, 0],
        [0, 0.8, 0],
      ],
      (t) => 0.34 - 0.05 * Math.sin(t * 3),
      6,
      14,
      0.72,
    ),
  );
  put(ball(0, 1.14, 0, 0.5, 0.56, 0.24, 18));
  put(ball(-0.24, 0.94, 0.12, 0.24, 0.32, 0.18, 14));
  put(ball(0.26, 0.98, 0.1, 0.2, 0.34, 0.16, 14));
  for (const [x, y, lean, long, r] of [
    [-0.36, 1.5, -0.2, 0.86, 0.105],
    [-0.13, 1.64, -0.06, 1.0, 0.112],
    [0.12, 1.62, 0.07, 0.94, 0.108],
    [0.34, 1.46, 0.2, 0.74, 0.09],
  ]) {
    const p = [0, 0.44, 0.76, 1].map((k) => [
      x + lean * long * k,
      y + long * k * (1 - 0.06 * k),
      0.02 + 0.3 * k * k,
    ]);
    for (let i = 0; i < 3; i++) lay(p[i], p[i + 1], r * (1.04 - i * 0.1), r * (0.98 - i * 0.1));
    for (const q of p) put(ball(...q, r * 1.02, r * 1.02, r * 1.02, 9), 0);
    lines.push([
      [0, 0.1, 0.27],
      [x * 0.3, 0.8, 0.33],
      [x * 0.9, y - 0.1, 0.24],
      ...p.slice(1).map(([a, b, c]) => [a, b, c + r * 1.06]),
    ]);
  }
  put(
    tube(
      [
        [-0.4, 0.92, 0.12],
        [-0.68, 1.2, 0.24],
        [-0.82, 1.52, 0.32],
      ],
      (t) => 0.15 - 0.04 * t,
      6,
      10,
    ),
  );
  put(ball(-0.82, 1.52, 0.32, 0.112, 0.112, 0.112, 10));
  lines.push([
    [0, 0.1, 0.27],
    [-0.2, 0.7, 0.34],
    [-0.5, 1.02, 0.34],
    [-0.68, 1.22, 0.38],
    [-0.82, 1.54, 0.43],
  ]);
  return lines;
}
/** A red cell of the blood: round, and hollow in the middle on both sides. */
export const redCell = (r, around = 16) =>
  new T.LatheGeometry(
    [
      [0, -0.07],
      [0.3, -0.09],
      [0.66, -0.2],
      [0.92, -0.14],
      [1, 0],
      [0.92, 0.14],
      [0.66, 0.2],
      [0.3, 0.09],
      [0, 0.07],
    ].map(([a, b]) => new T.Vector2(a * r, b * r)),
    around,
  );
