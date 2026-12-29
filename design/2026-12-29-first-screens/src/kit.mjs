// Shapes the world is made of. Everything here is made in code, from simple solids.
import { createRequire } from "node:module";
import { GlobalFonts } from "@napi-rs/canvas";
import { mat, signMaterial, THREE } from "./engine.mjs";

const require = createRequire(import.meta.url);
for (const [name, weights] of [
  ["fredoka", [400, 500, 600, 700]],
  ["rubik", [400, 500, 700]],
])
  for (const w of weights)
    for (const s of ["hebrew", "latin"])
      GlobalFonts.registerFromPath(
        require.resolve(`@fontsource/${name}/files/${name}-${s}-${w}-normal.woff2`),
        `${name[0].toUpperCase()}${s[0]}${w}`,
      );
export const title = (px, w = 600) => `${px}px Fh${w}, Fl${w}`;
export const body = (px, w = 400) => `${px}px Rh${w}, Rl${w}`;

/** Repeatable "random" numbers, so every picture comes out the same. */
export function random(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export const C = {
  grass: "#4fa94f",
  grassDark: "#2f8445",
  sand: "#efd9a0",
  road: "#e2cfa4",
  water: "#1f8fc4",
  trunk: "#7a4f2d",
  leaf: "#2f8f4e",
  leafLight: "#66b84a",
  pink: "#e8767c",
  berry: "#a8447f",
  wood: "#c98f4e",
  woodDark: "#8a5a30",
  stone: "#8b9aa5",
  cream: "#f7ecd2",
  teal: "#1fa3a8",
  coral: "#f2784b",
  sun: "#ffc83d",
  blue: "#3f7fd6",
  navy: "#1d3557",
  purple: "#8a5cc9",
  white: "#ffffff",
};

export function mesh(geometry, material, at = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, material, at, rot) => mesh(new THREE.BoxGeometry(w, h, d), material, at, rot);
export const cyl = (r1, r2, h, n, material, at, rot) =>
  mesh(new THREE.CylinderGeometry(r1, r2, h, n), material, at, rot);
export const ball = (r, material, at, detail = 1) =>
  mesh(new THREE.IcosahedronGeometry(r, detail), material, at);
export function group(at = [0, 0, 0], turn = 0, ...kids) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.y = turn;
  if (kids.length) g.add(...kids);
  return g;
}
/** A flat shape with thickness, standing up and facing the player. */
export function slab(points, depth, material, at, rot) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return mesh(g, material, at, rot);
}
export const smile = (r, thick, at) =>
  mesh(new THREE.TorusGeometry(r, thick, 5, 14, Math.PI * 0.8), mat("#1b2a33", 1), at, [
    0.15,
    0,
    Math.PI * 1.1,
  ]);
export const polygon = (n, r, turn = Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => [
    Math.cos(turn + (i / n) * 2 * Math.PI) * r,
    Math.sin(turn + (i / n) * 2 * Math.PI) * r,
  ]);

/** Paints a fraction, one number over the other. */
export function fraction(x, top, bottom, cx, cy, size, color, font = title) {
  x.fillStyle = color;
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.direction = "ltr";
  x.font = font(size, 700);
  x.fillText(String(top), cx, cy - size * 0.16);
  x.fillText(String(bottom), cx, cy + size * 0.88);
  x.fillRect(cx - size * 0.4, cy - size * 0.045, size * 0.8, size * 0.1);
}

/** A box with a sign painted on its front. */
export function signBox(w, h, d, color, draw, at, rot, tone = 0) {
  const side = mat(color, tone);
  const k = 110;
  const front = signMaterial(Math.round(w * k), Math.round(h * k), (x, W, H, sketch) => {
    x.fillStyle = sketch ? "#fff" : color;
    x.fillRect(0, 0, W, H);
    draw(x, W, H, sketch);
  });
  const m = mesh(new THREE.BoxGeometry(w, h, d), side, at, rot);
  const f = mesh(new THREE.PlaneGeometry(w * 0.985, h * 0.985), front, [0, 0, d / 2 + 0.012]);
  f.castShadow = false;
  m.userData.id = f.userData.id = `sign${m.id}`;
  m.add(f);
  return m;
}
export const words =
  (text, size, color = "#14323a", font = title) =>
  (x, w, h, sketch) => {
    x.fillStyle = sketch ? "#111" : color;
    x.font = font(size, 700);
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.direction = /[א-ת]/.test(text) ? "rtl" : "ltr";
    x.fillText(text, w / 2, h / 2 + size * 0.06);
  };

// ---------- nature

export function tree(x, z, kind = 0, s = 1) {
  const g = group([x, 0, z], (x * 7 + z * 3) % 3);
  g.scale.setScalar(s);
  g.add(cyl(0.16, 0.26, 1.7, 6, mat(C.trunk, 0.35), [0, 0.85, 0]));
  if (kind === 0) {
    g.add(cyl(0.1, 1.55, 2, 7, mat(C.leaf, 0.3), [0, 2.1, 0]));
    g.add(cyl(0.03, 1.15, 1.8, 7, mat(C.leafLight, 0.12), [0, 3.3, 0], [0, 0.4, 0]));
  } else if (kind === 1) {
    g.add(cyl(0.1, 1.5, 2, 7, mat(C.berry, 0.38), [0, 2.1, 0]));
    g.add(cyl(0.03, 1.1, 1.8, 7, mat(C.pink, 0.15), [0, 3.3, 0], [0, 0.4, 0]));
  } else {
    g.add(ball(1.25, mat(C.leafLight, 0.12), [0, 2.6, 0]));
    g.add(ball(0.85, mat(C.leaf, 0.25), [0.85, 2.1, 0.3]));
    g.add(ball(0.8, mat(C.leaf, 0.2), [-0.8, 2.2, -0.2]));
  }
  return g;
}
export function rock(x, z, s = 1) {
  const m = ball(0.7 * s, mat(C.stone, 0.22), [x, 0.25 * s, z], 0);
  m.scale.set(1.2, 0.8, 1);
  m.rotation.y = x * 3 + z;
  return m;
}
export function cloud(x, y, z, s = 1) {
  const m = mat(C.white, 0, { emissive: "#b9d6e8", emissiveIntensity: 0.5 });
  const g = group([x, y, z], 0);
  for (const [a, b, r] of [
    [-1.9, 0, 1],
    [-0.6, 0.45, 1.45],
    [0.9, 0.25, 1.2],
    [2.1, -0.05, 0.85],
  ]) {
    const p = ball(r, m, [a, b, 0], 1);
    p.scale.set(1.25, 0.75, 0.8);
    p.castShadow = false;
    p.userData.id = `cloud${g.id}`;
    p.userData.smooth = true;
    g.add(p);
  }
  g.scale.setScalar(s);
  return g;
}
export function mountain(x, z, r, h) {
  const g = group([x, -1, z], x);
  g.add(cyl(r * 0.18, r, h, 7, mat("#8fa9bf", 0.05), [0, h / 2, 0]));
  g.add(cyl(r * 0.02, r * 0.4, h * 0.36, 7, mat("#f3f9fd", 0), [0, h * 0.92, 0]));
  return g;
}
export function tuft(x, z, s = 1) {
  const g = group([x, 0, z], x * 5);
  for (const [a, t] of [
    [-0.13, 0.35],
    [0, 0],
    [0.13, -0.35],
  ])
    g.add(cyl(0.005, 0.055, 0.5 * s, 3, mat("#76c653", 0.05), [a, 0.22 * s, 0], [0, 0, t]));
  for (const k of g.children) k.castShadow = false;
  return g;
}

/** The ground: a round island with sand around it, water, and a road along `path`. */
export function island(r, { paths = [], patches = [], center = [0, 0], sea = 420 } = {}) {
  const g = group([center[0], 0, center[1]]);
  const n = 44;
  const wavy = (k, seed) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const q = k * (1 + 0.035 * Math.sin(a * 5 + seed) + 0.02 * Math.sin(a * 11 + seed * 2));
      return [Math.cos(a) * q, Math.sin(a) * q];
    });
  const flat = (pts, depth, material, y) => {
    const m = slab(pts, depth, material, [0, y - depth / 2, 0], [-Math.PI / 2, 0, 0]);
    m.castShadow = false;
    return m;
  };
  g.add(flat(wavy(r * 1.09, 1), 1.2, mat(C.sand, 0.02), -0.12));
  g.add(flat(wavy(r, 1), 1.2, mat(C.grass, 0), 0));
  const w = mesh(new THREE.CircleGeometry(sea, 60), mat(C.water, 0.02), [0, -0.75, 0], [-Math.PI / 2, 0, 0]);
  w.castShadow = false;
  g.add(w);
  const foam = flat(wavy(r * 1.12, 1), 0.1, mat("#a7e3f2", 0), -0.68);
  g.add(foam);
  const holder = group([-center[0], 0, -center[1]]);
  let level = 0.012;
  for (const { points, color, tone = 0.04 } of patches) {
    level += 0.006;
    const m = slab(
      points.map(([a, b]) => [a, -b]),
      0.02,
      mat(color, tone),
      [0, level, 0],
      [-Math.PI / 2, 0, 0],
    );
    m.castShadow = false;
    holder.add(m);
  }
  for (const { points, width = 2.6 } of paths) {
    level += 0.008;
    const m = road(points, width, level);
    holder.add(m);
  }
  g.add(holder);
  return g;
}
function road(points, width, y) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const left = [];
  const right = [];
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPoint(i / steps);
    const t = curve.getTangent(i / steps);
    const k = (width / 2) * (1 + 0.05 * Math.sin(i * 0.5));
    left.push([p.x + t.z * k, -(p.z - t.x * k)]);
    right.push([p.x - t.z * k, -(p.z + t.x * k)]);
  }
  const m = slab([...left, ...right.reverse()], 0.02, mat(C.road, 0), [0, y + 0.03, 0], [-Math.PI / 2, 0, 0]);
  m.castShadow = false;
  m.userData.id = "road";
  return m;
}
/** Small strokes on the water, so that a flat sea reads as sea without colour too. */
export function waves(spots) {
  const g = group();
  for (const [x, z, s] of spots) {
    const m = box(1.7 * s, 0.05, 0.12 * s, mat("#8fd6ee", 0.75), [x, -0.7, z], [0, 0.12, 0]);
    const k = box(
      1 * s,
      0.05,
      0.1 * s,
      mat("#8fd6ee", 0.75),
      [x + 1.1 * s, -0.7, z + 0.55 * s],
      [0, 0.12, 0],
    );
    m.castShadow = k.castShadow = false;
    g.add(m, k);
  }
  return g;
}

// ---------- the player

/** Our explorer: a cap, a scarf and a yellow backpack. `pose`: stand, run, throw, chop, glide. */
export function explorer(at, turn = Math.PI, pose = "stand", s = 1) {
  const g = group(at, turn);
  g.scale.setScalar(s);
  const skin = mat("#d79a6b", -0.45);
  const shirt = mat(C.teal, 0.22);
  const pants = mat("#31486b", 0.55);
  const boot = mat("#5b3a24", 0.7);
  const run =
    pose === "run" ? 0.62 : pose === "chop" || pose === "throw" ? 0.22 : pose === "glide" ? 0.12 : 0.05;
  for (const k of [-1, 1]) {
    const leg = group([k * 0.17, 0.78, 0]);
    leg.rotation.x = k * run;
    leg.add(cyl(0.13, 0.11, 0.62, 7, pants, [0, -0.3, 0]));
    leg.add(box(0.24, 0.18, 0.4, boot, [0, -0.67, 0.06]));
    g.add(leg);
    const arm = group([k * 0.36, 1.37, 0]);
    let [ax, az] = [-k * run * 1.1, k * 0.16];
    if (pose === "chop") [ax, az] = [-1.25, -k * 0.42];
    if (pose === "throw") [ax, az] = k === 1 ? [-2.5, -0.1] : [-0.9, k * 0.3];
    if (pose === "glide") [ax, az] = [-2.75, k * 0.12];
    if (pose === "point" && k === 1) [ax, az] = [-1.6, 0.25];
    if (pose === "cheer") [ax, az] = [-2.8, k * 0.35];
    arm.rotation.set(ax, 0, az);
    arm.add(cyl(0.1, 0.085, 0.52, 7, shirt, [0, -0.24, 0]));
    arm.add(ball(0.11, skin, [0, -0.55, 0]));
    g.add(arm);
  }
  g.add(cyl(0.27, 0.33, 0.72, 8, shirt, [0, 1.12, 0]));
  g.add(cyl(0.34, 0.34, 0.1, 8, mat("#5b3a24", 0.6), [0, 0.8, 0]));
  g.add(cyl(0.21, 0.25, 0.14, 8, mat(C.coral, 0.4), [0, 1.52, 0]));
  const head = ball(0.36, skin, [0, 1.86, 0], 2);
  head.userData.smooth = true;
  g.add(head);
  for (const k of [-1, 1]) g.add(ball(0.045, mat("#1b2a33", 1), [k * 0.13, 1.86, 0.335], 1));
  g.add(smile(0.11, 0.024, [0, 1.79, 0.31]));
  g.add(cyl(0.4, 0.4, 0.24, 10, mat("#6b3f22", 0.55), [0, 2, -0.13]));
  g.add(cyl(0.3, 0.41, 0.24, 10, mat(C.sun, -0.3), [0, 2.17, -0.03]));
  g.add(box(0.5, 0.05, 0.3, mat("#e9a91f", 0.12), [0, 2.08, 0.42], [0.12, 0, 0]));
  g.add(box(0.5, 0.58, 0.26, mat(C.sun, 0.02), [0, 1.18, -0.4]));
  g.add(box(0.36, 0.24, 0.1, mat("#e9a91f", 0.15), [0, 1.05, -0.56]));
  g.add(cyl(0.09, 0.09, 0.56, 7, mat(C.coral, 0.4), [0, 1.54, -0.42], [0, 0, Math.PI / 2]));
  return g;
}
export function axe(at, rot, s = 1) {
  const g = group(at);
  g.rotation.set(...rot);
  g.scale.setScalar(s);
  g.add(cyl(0.05, 0.06, 1.5, 6, mat(C.woodDark, 0.35), [0, 0, 0]));
  g.add(
    slab(
      [
        [0, 0.16],
        [0.4, 0.3],
        [0.48, 0],
        [0.4, -0.3],
        [0, -0.16],
        [-0.12, -0.12],
        [-0.12, 0.12],
      ],
      0.12,
      mat("#b9c8d2", 0.08),
      [0.02, 0.6, 0],
    ),
  );
  return g;
}
export function glider(at, turn, s = 1, dive = -0.3) {
  const g = group(at, turn);
  const w = group();
  w.rotation.x = dive;
  g.add(w);
  g.scale.setScalar(s);
  const wing = (k, color, tone) => {
    const p = new THREE.BufferGeometry();
    const v = [
      0,
      0.5,
      1.7,
      k * 3.2,
      0.1,
      -1.1,
      k * 1.7,
      0.15,
      -1.25,
      0,
      0.5,
      1.7,
      k * 1.7,
      0.15,
      -1.25,
      0,
      0.35,
      -1.0,
    ];
    p.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    p.computeVertexNormals();
    return mesh(p, mat(color, tone, { side: 2 }), [0, 0, 0]);
  };
  w.add(wing(1, C.coral, 0.03), wing(-1, C.sun, 0.35));
  w.add(cyl(0.035, 0.035, 2.6, 5, mat(C.navy, 0.8), [0, 0.42, 0.3], [Math.PI / 2 - 0.08, 0, 0]));
  for (const k of [-1, 1])
    g.add(cyl(0.025, 0.025, 1.6, 5, mat(C.navy, 0.8), [k * 0.32, -0.32, 0.25], [0, 0, k * 0.42]));
  g.add(cyl(0.035, 0.035, 1.35, 5, mat(C.navy, 0.8), [0, -1.02, 0.25], [0, 0, Math.PI / 2]));
  return g;
}

// ---------- places

export const fractionLabel = (a, b, color) => (x, w, h, sketch) =>
  fraction(x, a, b, w / 2, h / 2 - h * 0.05, h * 0.42, sketch ? "#111" : color);

/** Fractions: a workshop whose front wall is one whole, two halves, three thirds and four quarters. */
export function fractionHouse(at, turn = 0) {
  const g = group(at, turn);
  const W = 7.2;
  g.add(box(W + 0.7, 0.3, 5.7, mat(C.stone, 0.15), [0, 0.15, 0]));
  g.add(box(W - 0.2, 2.9, 4.6, mat(C.cream, 0), [0, 1.7, 0]));
  g.add(box(1.75, 2.35, 0.16, mat(C.woodDark, 0.6), [0, 1.45, 2.32]));
  g.add(
    box(
      1.4,
      2.05,
      0.14,
      mat("#ffe9a6", 0.03, { emissive: "#ffcf55", emissiveIntensity: 0.6 }),
      [0, 1.35, 2.38],
    ),
  );
  for (const k of [-1, 1]) {
    g.add(box(1.35, 1.1, 0.12, mat(C.woodDark, 0.5), [k * 2.25, 1.75, 2.32]));
    g.add(box(1.08, 0.84, 0.12, mat("#7fd0e6", 0.12), [k * 2.25, 1.75, 2.37]));
  }
  const rows = [
    [2, C.coral, 0, "#fff"],
    [3, C.sun, 0, "#14323a"],
    [4, C.teal, 0, "#fff"],
  ];
  rows.forEach(([n, color, tone, text], r) => {
    const w = W / n;
    for (let i = 0; i < n; i++)
      g.add(
        signBox(
          w - 0.09,
          1.16,
          4.9,
          color,
          fractionLabel(1, n, text),
          [-W / 2 + w * (i + 0.5), 3.78 + r * 1.23, 0],
          [0, 0, 0],
          tone,
        ),
      );
  });
  g.add(box(W + 0.5, 0.22, 5.3, mat(C.navy, 0.5), [0, 6.98, 0]));
  const pie = (from, color, off, tone) => {
    const a = from * Math.PI * 2;
    const pts = [[0, 0]];
    for (let i = 0; i <= 8; i++) {
      const t = a + (i / 8) * (Math.PI / 2);
      pts.push([Math.cos(t) * 1.65, Math.sin(t) * 1.65]);
    }
    const m = a + Math.PI / 4;
    return slab(pts, 0.55, mat(color, tone), [Math.cos(m) * off, 8.95 + Math.sin(m) * off, 0.6]);
  };
  g.add(
    pie(0, C.sun, 0.55, 0.3),
    pie(0.25, C.coral, 0.06, 0),
    pie(0.5, C.coral, 0.06, 0),
    pie(0.75, C.coral, 0.06, 0),
  );
  g.add(cyl(0.12, 0.12, 0.5, 6, mat(C.navy, 0.8), [0, 7.2, 0.6]));
  return g;
}

/** The multiplication table: a tower where the windows stand in rows and columns. */
export function windowTower(
  at,
  turn = 0,
  { rows = 5, cols = 4, lit = () => true, w = 5.4, sign = "×", glow } = {},
) {
  const g = group(at, turn);
  const fh = 1.75;
  const H = rows * fh;
  const D = 4;
  g.add(box(w + 0.8, 0.3, D + 1, mat(C.stone, 0.15), [0, 0.15, 0]));
  g.add(box(w, 1.7, D, mat("#5b7fc7", 0.12), [0, 1.1, 0]));
  g.add(
    box(1.4, 1.35, 0.14, mat("#ffe9a6", 0.03, { emissive: "#ffcf55", emissiveIntensity: 0.6 }), [
      0,
      0.97,
      D / 2 + 0.04,
    ]),
  );
  for (let r = 0; r < rows; r++) {
    const y = 1.95 + r * fh;
    g.add(box(w, fh, D, mat(r % 2 ? "#dfe8fb" : "#cbd9f6", 0), [0, y + fh / 2, 0]));
    g.add(box(w + 0.3, 0.14, D + 0.3, mat("#3a5da8", 0.4), [0, y, 0]));
    const cw = (w - 0.5) / cols;
    for (let c = 0; c < cols; c++) {
      const on = lit(r, c);
      const x = -((cols - 1) / 2) * cw + c * cw;
      const ww = Math.min(cw * 0.7, 1);
      const frame = box(ww + 0.16, 1.16, 0.12, mat(C.white, 0), [x, y + 0.93, D / 2 + 0.03]);
      frame.userData.islandOnly = true;
      g.add(frame);
      const strong = glow?.(r, c);
      const m = on
        ? mat(strong ? "#ffb31f" : "#ffd95e", strong ? 0.42 : 0, {
            emissive: strong ? "#ff9d00" : "#ffb91f",
            emissiveIntensity: 0.55,
          })
        : mat("#2b3f63", 0.88);
      g.add(box(ww, 1, 0.12, m, [x, y + 0.93, D / 2 + 0.08]));
    }
  }
  const top = 1.95 + H;
  g.add(box(w + 0.5, 0.26, D + 0.5, mat("#3a5da8", 0.4), [0, top + 0.13, 0]));
  if (sign) {
    const arm = (t) => box(2.6, 0.62, 0.5, mat(C.coral, 0.05), [0, top + 1.55, 0.2], [0, 0, t]);
    g.add(arm(Math.PI / 4), arm(-Math.PI / 4));
    for (const k of g.children.slice(-2)) k.userData.id = `x${g.id}`;
  }
  return g;
}
export function crate(size, color, at, draw, tone = 0, rot = [0, 0, 0]) {
  const g = group(at);
  g.rotation.set(...rot);
  g.add(signBox(size, size, size, color, draw ?? (() => {}), [0, 0, 0], [0, 0, 0], tone));
  const t = size * 0.09;
  for (const k of [-1, 1]) {
    g.add(box(size + 0.03, t, size + 0.03, mat(C.woodDark, 0.45), [0, (k * (size - t)) / 2, 0]));
  }
  return g;
}
/** A round-ended boat, seen from the side or from the front. */
export function boat(at, turn, color, s = 1, tone = 0) {
  const g = group(at, turn);
  g.scale.setScalar(s);
  const hull = [
    [-2.3, 0.95],
    [2.5, 0.95],
    [1.9, 0.1],
    [1.4, -0.25],
    [-1.6, -0.25],
    [-2.1, 0.1],
  ];
  g.add(slab(hull, 2.1, mat(color, tone), [0, 0, 0]));
  g.add(box(4.9, 0.18, 2.3, mat(C.cream, 0), [0.08, 0.98, 0]));
  return g;
}
/** Long division: a warehouse by the water, with a crane that shares crates between boats. */
export function warehouse(at, turn = 0) {
  const g = group(at, turn);
  g.add(box(7.2, 0.3, 5.4, mat(C.stone, 0.15), [0, 0.15, 0]));
  g.add(box(6.4, 3.4, 4.6, mat("#d8674a", 0.1), [0, 2, 0]));
  for (let i = 0; i < 3; i++) {
    const x = -2.13 + i * 2.13;
    g.add(
      slab(
        [
          [-1.07, 0],
          [1.07, 0],
          [1.07, 1.5],
        ],
        4.9,
        mat("#5d2f3a", 0.45),
        [x, 3.7, 0],
      ),
    );
  }
  g.add(
    box(
      2.2,
      2.4,
      0.16,
      mat("#ffe9a6", 0.03, { emissive: "#ffcf55", emissiveIntensity: 0.6 }),
      [-1.4, 1.5, 2.3],
    ),
  );
  g.add(signBox(2.5, 1.15, 0.18, "#fff7e0", words("72 : 3", 62), [1.5, 2.55, 2.36]));
  g.add(
    crate(1, "#f0a94b", [3.9, 0.5, 2.6]),
    crate(1, "#f0a94b", [5, 0.5, 2.4]),
    crate(1, "#f0a94b", [4.4, 1.5, 2.5]),
  );
  const crane = group([5.6, 0, -0.6]);
  crane.add(box(0.5, 8, 0.5, mat(C.sun, 0.12), [0, 4, 0]));
  crane.add(box(7.4, 0.42, 0.42, mat(C.sun, 0.12), [1.7, 8.1, 0]));
  crane.add(box(1, 0.9, 0.9, mat(C.navy, 0.6), [-1.6, 7.75, 0]));
  crane.add(cyl(0.03, 0.03, 2.4, 4, mat(C.navy, 0.9), [4.4, 6.8, 0]));
  crane.add(crate(1.15, "#f0a94b", [4.4, 5.1, 0]));
  g.add(crane);
  return g;
}
/** Geometry: houses that are the shapes themselves. */
export function shapeTown(at, turn = 0) {
  const g = group(at, turn);
  const win = (x, y, z, s = 0.7) => [
    box(s + 0.16, s + 0.16, 0.1, mat(C.white, 0), [x, y, z]),
    box(s, s, 0.1, mat("#7fd0e6", 0.2), [x, y, z + 0.05]),
  ];
  const lit = mat("#ffe9a6", 0.03, { emissive: "#ffcf55", emissiveIntensity: 0.6 });
  // Triangle
  g.add(
    slab(
      [
        [-3, 0],
        [3, 0],
        [0, 5.2],
      ],
      4,
      mat(C.coral, 0.03),
      [0, 0, 0],
    ),
  );
  g.add(box(1.1, 1.7, 0.12, lit, [0, 0.85, 2.05]), ...win(0, 2.85, 2.05, 0.75));
  // Square
  g.add(box(4, 4, 4, mat(C.blue, 0.12), [-5.8, 2, 0.6], [0, 0.2, 0]));
  g.add(
    group(
      [-5.8, 0, 0.6],
      0.2,
      box(1, 1.7, 0.12, lit, [0, 0.85, 2.05]),
      ...win(-1.1, 2.9, 2.05),
      ...win(1.1, 2.9, 2.05),
    ),
  );
  // Pentagon
  g.add(slab(polygon(5, 2.75), 3.2, mat(C.purple, 0.2), [6, 2.2, 0.4], [0, -0.2, 0]));
  g.add(group([6, 0, 0.4], -0.2, box(1, 1.6, 0.12, lit, [0, 0.8, 1.68]), ...win(0, 3, 1.66, 0.8)));
  // A round tower with a cone, and a six-sided tower behind
  g.add(
    cyl(1.3, 1.3, 6.4, 14, mat("#f5dfa6", 0), [-2.6, 3.2, -5]),
    cyl(0.05, 1.8, 2.6, 14, mat(C.berry, 0.35), [-2.6, 7.6, -5]),
  );
  g.add(
    cyl(1.7, 1.7, 7.6, 6, mat("#7cc7a0", 0.05), [3.6, 3.8, -5.4]),
    cyl(2, 2, 0.35, 6, mat(C.navy, 0.55), [3.6, 7.7, -5.4]),
  );
  return g;
}
/** A gate over the road, with the name of the area. */
export function gate(at, turn, text, color, ink = "#fff", w = 6, size = 92) {
  const g = group(at, turn);
  for (const k of [-1, 1]) {
    g.add(box(0.55, 4.2, 0.55, mat(C.cream, 0.02), [(k * w) / 2, 2.1, 0]));
    g.add(box(0.8, 0.35, 0.8, mat(C.stone, 0.2), [(k * w) / 2, 0.17, 0]));
  }
  g.add(signBox(w + 1.1, 1.25, 0.5, color, words(text, size, ink), [0, 4.6, 0]));
  return g;
}
/** An area that is not open yet: a pale islet under a cloud. */
export function futureIslet(at, kind) {
  const g = group(at);
  const pale = mat("#a9c9d3", 0.0);
  const paler = mat("#c9e0e6", 0.0);
  g.add(cyl(7, 7.8, 1.2, 14, mat("#b9d8c4", 0), [0, -0.5, 0]));
  if (kind === "abc") {
    for (const [i, t] of ["A", "B", "C"].entries())
      g.add(
        signBox(
          2.3,
          2.3,
          2.3,
          "#a9c9d3",
          words(t, 190, "#5d7f8c"),
          [-2.6 + i * 2.6, 1.2 + (i === 1 ? 1.9 : 0), 0],
          [0, 0.2 - i * 0.2, 0],
        ),
      );
  } else if (kind === "book") {
    for (const k of [-1, 1]) {
      g.add(box(3.6, 0.35, 4.6, pale, [k * 1.75, 1.5, 0], [0.45, 0, k * 0.2]));
      g.add(box(3.3, 0.35, 4.2, paler, [k * 1.65, 1.8, 0.05], [0.45, 0, k * 0.2]));
    }
  } else {
    const globe = ball(2.5, pale, [0, 3, 0], 2);
    globe.userData.smooth = true;
    g.add(globe, cyl(0.3, 1.3, 0.8, 10, paler, [0, 0.4, 0]));
    g.add(mesh(new THREE.TorusGeometry(2.95, 0.13, 6, 30), paler, [0, 3, 0], [0.4, 0.5, 0]));
  }
  return g;
}

export function light(scene, { at = [18, 34, 22], span = 40, focus = [0, 0, -12], power = 3.1 } = {}) {
  const sun = new THREE.DirectionalLight("#fff3d6", power);
  sun.position.set(focus[0] + at[0], at[1], focus[2] + at[2]);
  sun.target.position.set(...focus);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 140 });
  scene.add(sun, sun.target, new THREE.HemisphereLight("#e2f1ff", "#8fae7c", 2.2));
}
/** Sky: deep blue above, pale at the horizon. In the sketch the sky stays paper. */
export function sky(scene, { fog = [45, 190], low = "#c6e8f7", high = "#3f97de" } = {}) {
  const geo = new THREE.SphereGeometry(300, 32, 20);
  const p = geo.attributes.position;
  const a = new THREE.Color(low);
  const b = new THREE.Color(high);
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / 165));
    const c = a.clone().lerp(b, t ** 0.75);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const m = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  m.material.userData.tone = 0;
  m.userData.islandOnly = true;
  scene.add(m);
  if (fog) scene.fog = new THREE.Fog(low, ...fog);
}
