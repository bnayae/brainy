// DATA=folder node --test solid.test.mjs   Held against the shapes themselves, not against what we wrote down about them: along everything
// that stands in the area nobody walks into any part of it, and the camera never stands in one, wherever one looks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BODY, camera, eyeAt, height, round, stand } from "./walk.js";

const D = process.env.DATA,
  { walk, parts, start } = JSON.parse(readFileSync(`${D}/area.json`, "utf8")),
  raw = readFileSync(`${D}/area.bin`),
  bin = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const PASS = ["bridge", "boat", "quay", "gondola", "rope", "cable", "balloon", "duck"];
const [x0, x1, z0, z1] = walk.room,
  C = 0.4,
  STEP = 0.11,
  grid = new Map();
const key = (x, y, z) =>
  (Math.floor(x / C) + 200) * 4e5 + (Math.floor(z / C) + 200) * 500 + Math.floor(y / C) + 9;
const put = (x, y, z, name) => {
  if (y < 0.25 || y > 9 || x < x0 - 0.3 || x > x1 + 0.3 || z < z0 - 0.3 || z > z1 + 0.3) return;
  const k = key(x, y, z);
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push([x, y, z, name]);
};
const cut = (a, b, c, name) => {
  const e = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ],
    l = e.map(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])),
    m = Math.max(...l);
  if (m <= STEP)
    return put((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3, name);
  const [p, q, r] = e[l.indexOf(m)],
    h = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  put(...h, name);
  cut(p, h, r, name);
  cut(h, q, r, name);
};
for (const p of parts) {
  if (PASS.some((w) => p.name.includes(w))) continue;
  const P = new Float32Array(bin, p.P[0], p.P[1]),
    I = new (p.wide ? Uint32Array : Uint16Array)(bin, p.I[0], p.I[1]);
  for (const [x, y, z, t] of p.spots) {
    const c = Math.cos(t),
      s = Math.sin(t),
      at = (i) => [
        x + P[i * 3] * c + P[i * 3 + 2] * s,
        y + P[i * 3 + 1],
        z - P[i * 3] * s + P[i * 3 + 2] * c,
      ];
    for (let i = 0; i < I.length; i += 3) {
      const v = [at(I[i]), at(I[i + 1]), at(I[i + 2])],
        out = (k, lo, hi) =>
          Math.max(v[0][k], v[1][k], v[2][k]) < lo || Math.min(v[0][k], v[1][k], v[2][k]) > hi;
      if (!out(0, x0 - 0.3, x1 + 0.3) && !out(1, 0.25, 9) && !out(2, z0 - 0.3, z1 + 0.3)) cut(...v, p.name);
    }
  }
}
/** The nearest painted point within `r`, measured on the ground or in the air. */
const nearest = (x, y, z, r, flat, y0, y1) => {
  let best = null,
    far = r;
  for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++)
    for (let k = Math.floor((z - r) / C); k <= Math.floor((z + r) / C); k++)
      for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++)
        for (const q of grid.get(key((i + 0.5) * C, (j + 0.5) * C, (k + 0.5) * C)) ?? []) {
          if (q[1] < y0 || q[1] > y1) continue;
          const d = Math.hypot(q[0] - x, q[2] - z, flat ? 0 : q[1] - y);
          if (d < far) [far, best] = [d, q];
        }
  return best && { far, name: best[3], at: best.slice(0, 3).map((v) => +v.toFixed(2)) };
};
const G = 0.2,
  seen = new Map(),
  todo = [[Math.round(start[0] / G), Math.round(start[1] / G)]];
while (todo.length) {
  const [i, j] = todo.pop(),
    k = `${i},${j}`,
    [a, b] = stand(walk, i * G, j * G);
  if (seen.has(k) || Math.hypot(a - i * G, b - j * G) > 1e-6) continue;
  seen.set(k, [i * G, j * G]);
  todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
}
// where one comes to when one runs along or against things: the last step before each of them
const edge = [...seen.values()].filter(([x, z]) =>
  [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([a, b]) => !seen.has(`${Math.round(x / G) + a},${Math.round(z / G) + b}`)),
);
const tell = (list) => {
  const by = {};
  for (const q of list) {
    by[q.name] ??= { n: 0, ...q };
    by[q.name].n++;
  }
  return JSON.stringify(by);
};
test("nobody walks into anything that is drawn", () => {
  const bad = [];
  for (const [x, z] of seen.values()) {
    const y = height(walk, x, z),
      q = nearest(x, 0, z, BODY - 0.1, true, y + 0.32, y + 1.7);
    if (q) bad.push({ ...q, me: [x, z].map((v) => +v.toFixed(1)) });
  }
  assert.equal(bad.length, 0, `${bad.length} of ${seen.size}: ${tell(bad)}`);
});
test("the camera stands in nothing that is drawn", () => {
  const bad = [];
  let n = 0;
  const step = Math.max(1, Math.round(edge.length / 420));
  edge.forEach(([x, z], i) => {
    if (i % step) return;
    const y = height(walk, x, z);
    for (let a = 0; a < 6.28; a += 0.5236)
      for (const pitch of [-0.3, 0.02, 0.35]) {
        const yaw = a + round(walk, x, y, z, a, pitch, 5.98),
          d = camera(walk, x, y, z, yaw, pitch, 5.98),
          e = eyeAt(walk, x, y, z, yaw, pitch, d);
        n++;
        const q = nearest(...e, 0.11, false, e[1] - 0.11, e[1] + 0.11);
        if (q) bad.push({ ...q, d: +d.toFixed(2), me: [x, z, a, pitch].map((v) => +v.toFixed(1)) });
      }
  });
  assert.equal(bad.length, 0, `${bad.length} of ${n}: ${tell(bad)}`);
});
