// The forms of the white cell in the hall of skeletons. Each one has as few triangles as it can do with.
import * as T from "three";

const V = (...a) => new T.Vector3(...a);
export const ball = (x, y, z, a, b = a, c = a, n = 12) =>
  new T.SphereGeometry(1, n, Math.max(4, Math.round(n * 0.65))).scale(a, b, c).translate(x, y, z);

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
function shape(at, index) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
