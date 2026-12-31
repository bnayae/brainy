// The decoder's sweater, put right on her body: the top in the middle, shoulders that slope, and sleeves that make the
// roundness of the shoulder by themselves. Works on the light file, at rest, and leaves triangles, bones and paint alone.
//   npm i sharp                                       (beside the packages that character.mjs needs)
//   node decoder-sweater.mjs decoder.glb out.glb
// Once only: a file that went through it is already right.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const [from, to] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(from);

const soft = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const along = (rows, x) => {
  if (x <= rows[0][0]) return rows[0][1];
  for (let i = 1; i < rows.length; i++)
    if (x <= rows[i][0]) {
      const [[a, u], [b, v]] = [rows[i - 1], rows[i]];
      return u + ((v - u) * (x - a)) / (b - a);
    }
  return rows.at(-1)[1];
};
// how far the sweater stands beside the spine, by height (metres)
const ASIDE = [
  [0.82, 0],
  [0.92, 0.008],
  [1.0, 0.018],
  [1.06, 0.024],
  [1.12, 0.03],
  [1.17, 0.038],
  [1.22, 0.036],
  [1.26, 0.03],
  [1.3, 0.026],
];
// how much of its width it keeps, by height: straight at the ribs, sloping from the shoulder to the neck
const WIDTH = [
  [1.02, 1],
  [1.12, 0.96],
  [1.16, 0.95],
  [1.21, 0.93],
  [1.235, 0.87],
  [1.255, 0.77],
  [1.3, 0.62],
];
// the sleeve, from the shoulder (0) to the elbow (1): how much it grows outwards, and how thick it stays
const OUT = [
  [-0.25, 0.002],
  [-0.1, 0.013],
  [0.05, 0.024],
  [0.2, 0.019],
  [0.4, 0.006],
  [0.6, 0],
];
const THICK = [
  [0.2, 1],
  [0.45, 0.92],
  [0.8, 0.85],
  [1.2, 0.87],
  [1.6, 0.95],
];
const SHOULDER = [0.13, 1.177];
const ELBOW = [0.191, 0.962];
// from the elbow (0) to the wrist (1): the sleeve gathers into its cuff
const CUFF = [
  [0.25, 1],
  [0.5, 0.97],
  [0.68, 0.94],
  [0.78, 0.93],
  [0.9, 0.97],
];
const WRIST = [0.238, 0.81, 0.138];

// the hood is open in the middle already; only its far side stood out too much
const hood = ([x, y, z]) => [
  x > 0 ? x * (1 - 0.2 * soft(0.06, 0.13, x)) : x,
  y,
  z + 0.012 * soft(0.03, 0.09, z),
];

const by = (a, [x, y, z]) => [0, 1, 2].map((k) => a[k] * x + a[4 + k] * y + a[8 + k] * z + a[12 + k]);
const turned = (m) => {
  // a size and a place, no turning
  const s = [m[0], m[5], m[10]];
  return ([x, y, z]) => [(x - m[12]) / s[0], (y - m[13]) / s[1], (z - m[14]) / s[2]];
};
const body = ([x, y, z]) => {
  const k = along(WIDTH, y);
  // The collar stays inside the hood, and the back is full enough for the open end of the sleeve to end inside it.
  const collar = soft(1.205, 1.25, y);
  const full = 1 + 0.1 * soft(1.04, 1.12, y) * (1 - collar);
  return [
    (x - along(ASIDE, y)) * k * (1 - 0.12 * collar),
    y,
    z * (z < 0 ? full * (1 - 0.15 * collar) : 1 - 0.42 * collar),
  ];
};
const sleeve = ([x, y, z]) => {
  const g = Math.sign(x);
  const p = [x * g, y];
  const d = [ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1]];
  const l = Math.hypot(...d);
  const [dx, dy] = [d[0] / l, d[1] / l];
  const r = [p[0] - SHOULDER[0], p[1] - SHOULDER[1]];
  const a = r[0] * dx + r[1] * dy;
  const t = a / l;
  let s = -r[0] * dy + r[1] * dx; // outwards is more
  const k = along(THICK, t);
  s = s * k + along(OUT, t) * soft(-0.03, 0.02, s);
  // the open end, under the arm, goes into the body
  const hidden = soft(0.01, 0.05, -s) * (1 - soft(0.3, 0.6, t));
  s -= 0.012 * hidden;
  const at = [
    SHOULDER[0] + dx * a - dy * s,
    SHOULDER[1] + dy * a + dx * s,
    -0.012 + (z + 0.012) * (1 + (k - 1) * 0.7) * (1 - 0.6 * hidden),
  ];
  const low = [...ELBOW, -0.001];
  const f = WRIST.map((v, i) => v - low[i]);
  const u = f.reduce((n, v, i) => n + v * (at[i] - low[i]), 0) / f.reduce((n, v) => n + v * v, 0);
  const c = along(CUFF, u);
  const [ax, ay, az] = at.map((v, i) => low[i] + f[i] * u + (v - low[i] - f[i] * u) * c);
  return [g * ax, ay, az];
};
// Under the arm the light file has a crumpled fold, which cuts a jagged notch into the back. It becomes a plain one.
const smooth = (at, P, index) => {
  const key = (i) => P[i].map((c) => c.toFixed(4)).join();
  const spots = new Map();
  for (const i of at.keys()) spots.set(key(i), { p: at.get(i), near: new Set(), much: 0 });
  for (let i = 0; i < index.length; i += 3)
    if (at.has(index[i])) {
      const three = [0, 1, 2].map((k) => spots.get(key(index[i + k])));
      for (const a of three) for (const b of three) if (a !== b) a.near.add(b);
    }
  for (const [i] of at) {
    const [x, y] = [Math.abs(P[i][0]) - SHOULDER[0], P[i][1] - SHOULDER[1]];
    const [dx, dy] = [ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1]];
    const l = Math.hypot(dx, dy);
    const [t, s] = [(x * dx + y * dy) / l / l, (y * dx - x * dy) / l];
    spots.get(key(i)).much = (1 - soft(-0.02, 0.02, s)) * soft(0.08, 0.24, t) * (1 - soft(0.6, 0.95, t));
  }
  for (let n = 0; n < 14; n++) {
    const next = [...spots.values()].map(({ p, near, much }) =>
      p.map((v, k) => v + ([...near].reduce((a, b) => a + b.p[k], 0) / near.size - v) * 0.6 * much),
    );
    [...spots.values()].forEach((o, i) => {
      o.p = next[i];
    });
  }
  for (const i of at.keys()) at.set(i, spots.get(key(i)).p);
};
// The paint of the sleeve is a little more purple than the sweater wherever the drawing didn't show it.
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const paint = async (material, blur) => {
  const { data, info } = await sharp(Buffer.from(material.getBaseColorTexture().getImage()))
    .removeAlpha()
    .blur(blur)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return ([u, v]) => {
    const i =
      3 *
      (Math.min(info.height - 1, Math.floor(v * info.height)) * info.width +
        Math.min(info.width - 1, Math.floor(u * info.width)));
    return [0, 1, 2].map((k) => linear(data[i + k] / 255));
  };
};
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
// Stripes of light from the window in the drawing, and holes between folds, fell on the paint of the sleeves. Folds stay,
// but no spot is much lighter or darker than what is around it.
const calm = async (texture, [u0, v0, u1, v1]) => {
  const image = sharp(Buffer.from(texture.getImage())).removeAlpha();
  const { data, info } = await image.clone().raw().toBuffer({ resolveWithObject: true });
  const wide = await image.clone().blur(26).raw().toBuffer();
  const light = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  for (let y = Math.floor(v0 * info.height); y < v1 * info.height; y++)
    for (let x = Math.floor(u0 * info.width); x < u1 * info.width; x++) {
      const i = 3 * (y * info.width + x);
      const [now, around] = [light(data, i) + 1, light(wide, i) + 1];
      const r = now / around;
      const to = r > 1 ? 1 + 0.12 * Math.tanh((r - 1) / 0.12) : 1 - 0.3 * Math.tanh((1 - r) / 0.3);
      for (let k = 0; k < 3; k++) {
        // the colour of a stripe is not the colour of the cloth either
        const own = (data[i + k] * around * to) / now;
        data[i + k] = Math.min(255, own + (wide[i + k] * to - own) * 0.6);
      }
    }
  texture
    .setImage(await sharp(data, { raw: info }).webp({ quality: 88, effort: 6 }).toBuffer())
    .setMimeType("image/webp");
};
const HOLD = 0.75;
let moved = 0;
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh || !/^cloth/.test(mesh.getName())) continue;
  const [bone] = node.getSkin().listJoints();
  const [m, b] = [bone.getWorldMatrix(), node.getSkin().getInverseBindMatrices().getElement(0, [])];
  const whole = Array.from({ length: 4 }, (_, c) =>
    [0, 1, 2, 3].map((r) => [0, 1, 2, 3].reduce((n, k) => n + m[k * 4 + r] * b[c * 4 + k], 0)),
  ).flat();
  if ([1, 2, 4, 6, 8, 9].some((i) => Math.abs(whole[i]) > 1e-4)) throw new Error(`turned: ${whole}`);
  const back = turned(whole);
  for (const p of mesh.listPrimitives()) {
    const at = p.getAttribute("POSITION");
    const index = p.getIndices().getArray();
    const n = at.getCount();
    const P = Array.from({ length: n }, (_, i) => by(whole, at.getElement(i, [])));
    const root = P.map((_, i) => i);
    const top = (i) => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    };
    const same = new Map();
    P.forEach((v, i) => {
      const k = v.map((c) => c.toFixed(4)).join();
      if (same.has(k)) root[top(i)] = top(same.get(k));
      else same.set(k, i);
    });
    for (let i = 0; i < index.length; i += 3) {
      root[top(index[i])] = top(index[i + 1]);
      root[top(index[i + 1])] = top(index[i + 2]);
    }
    const pieces = new Map();
    for (const i of P.keys()) pieces.set(top(i), [...(pieces.get(top(i)) ?? []), i]);
    await calm(p.getMaterial().getBaseColorTexture(), [0.588, 0, 0.785, 0.232]);
    const seen = await paint(p.getMaterial(), 22);
    const color = p.getAttribute("COLOR_0");
    const uv = p.getAttribute("TEXCOORD_0");
    const shown = (i) => seen(uv.getElement(i, [])).map((v, k) => v * color.getElement(i, [])[k]);
    const big = [...pieces.values()].find(
      (q) =>
        Math.max(...q.map((i) => P[i][1])) > 1.2 &&
        Math.max(...q.map((i) => P[i][1])) - Math.min(...q.map((i) => P[i][1])) > 0.5 &&
        Math.min(...q.map((i) => P[i][0])) < -0.05 &&
        Math.max(...q.map((i) => P[i][0])) > 0.05,
    );
    const cloth = [0, 1, 2].map((k) => middle(big.map((i) => shown(i)[k])));
    // the paint of the sweater is lighter and warmer around the shoulders
    const above = [0, 1, 2].map((k) =>
      middle(big.filter((i) => P[i][1] > 1.1 && P[i][2] > -0.03).map((i) => shown(i)[k])),
    );
    console.log(
      "sweater",
      above.map((v) => v.toFixed(3)).join(" "),
      "and below",
      cloth.map((v) => v.toFixed(3)).join(" "),
    );
    const [joints, weights] = [p.getAttribute("JOINTS_0"), p.getAttribute("WEIGHTS_0")];
    const bones = node
      .getSkin()
      .listJoints()
      .map((j) => j.getName().replace(/^.*:/, ""));
    // The seam at the shoulder belongs to the shoulder: when the arm swings, the top of the sleeve stays on her.
    const hold = (i, [x, y]) => {
      const r = [Math.abs(x) - SHOULDER[0], y - SHOULDER[1]];
      const t =
        (r[0] * (ELBOW[0] - SHOULDER[0]) + r[1] * (ELBOW[1] - SHOULDER[1])) /
        ((ELBOW[0] - SHOULDER[0]) ** 2 + (ELBOW[1] - SHOULDER[1]) ** 2);
      const share = HOLD * (1 - soft(-0.12, 0.34, t));
      if (share < 0.01) return;
      const mine = bones.indexOf(x > 0 ? "LeftShoulder" : "RightShoulder");
      if (mine < 0) throw new Error(`no shoulder in ${bones.join()}`);
      const all = new Map([[mine, share]]);
      const [j, w] = [joints.getElement(i, []), weights.getElement(i, [])];
      const sum = w.reduce((a, b) => a + b, 0);
      for (const [k, b] of j.entries()) all.set(b, (all.get(b) ?? 0) + (w[k] / sum) * (1 - share));
      const best = [...all].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const kept = best.reduce((a, [, v]) => a + v, 0);
      while (best.length < 4) best.push([0, 0]);
      joints.setElement(
        i,
        best.map(([b]) => b),
      );
      weights.setElement(
        i,
        best.map(([, v]) => v / kept),
      );
    };
    for (const points of pieces.values()) {
      const low = [0, 1, 2].map((k) => Math.min(...points.map((i) => P[i][k])));
      const high = [0, 1, 2].map((k) => Math.max(...points.map((i) => P[i][k])));
      if (high[1] < 0.95) continue;
      const kind =
        low[0] > 0.05 || high[0] < -0.05
          ? "sleeve"
          : high[1] - low[1] > 0.4
            ? "body"
            : mesh.getName().startsWith("cloth")
              ? "hood"
              : high[1] < 1.3 && low[2] > 0.03
                ? "string"
                : "";
      console.log(
        mesh.getName(),
        kind || "left alone",
        points.length,
        low.map((v) => v.toFixed(3)).join(" "),
        high.map((v) => v.toFixed(3)).join(" "),
      );
      if (!kind) continue;
      const way = kind === "sleeve" ? sleeve : kind === "body" ? body : hood;
      const placed = new Map(points.map((i) => [i, way(P[i])]));
      if (kind === "sleeve") smooth(placed, P, index);
      for (const i of points) {
        if (kind === "sleeve") {
          const now = color.getElement(i, []);
          const high = soft(0.98, 1.17, P[i][1]);
          const base = seen(uv.getElement(i, []));
          color.setElement(
            i,
            now.map((v, k) =>
              k > 2
                ? v
                : Math.min(1, v + (((cloth[k] + (above[k] - cloth[k]) * high) * 1.1) / base[k] - v) * 0.85),
            ),
          );
        }
        if (kind === "sleeve") hold(i, P[i]);
        at.setElement(i, back(placed.get(i)));
        moved++;
      }
    }
  }
}
// Her shoulders themselves were too low: from the chin to the shoulder was half a head more than in the drawing. The bones
// go up, and the arms, the sleeves and the hands with them.
const RAISED = 0.055;
for (const node of doc.getRoot().listNodes())
  if (/(Left|Right)Shoulder$/.test(node.getName())) {
    const [x, y, z] = node.getTranslation();
    node.setTranslation([x, y + RAISED, z]);
    console.log(node.getName(), node.getTranslation().join(" "), "turned", node.getRotation().join(" "));
  }
await io.write(to, doc);
console.log(moved, "points moved");
