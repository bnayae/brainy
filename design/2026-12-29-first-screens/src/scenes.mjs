// The 3D side of every screen: what stands where, and where the camera is on a phone and on a computer.
import { mat, THREE } from "./engine.mjs";
import * as K from "./kit.mjs";

const { C, box, cyl, ball, group, slab, crate, words } = K;

const PLACES = {
  fractions: [5.6, 0, -23],
  tower: [15.5, 0, -32],
  division: [25.5, 0, -28],
  geometry: [-13.5, 0, -26],
};
const inside = (x, z, r) => x * x + z * z < r * r;

/** The first island: geometry on one side, math on the other, and room to grow around it. */
function world({ trees = 90, future = true, mountains = true } = {}) {
  const s = new THREE.Scene();
  K.sky(s);
  const oval = (cx, cz, a, b, n = 26) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      const k = 1 + 0.06 * Math.sin(t * 3 + cx);
      return [cx + Math.cos(t) * a * k, cz + Math.sin(t) * b * k];
    });
  s.add(
    K.island(40, {
      center: [4, -20],
      patches: [
        { points: oval(-14, -25, 13, 9), color: "#a5cf7a" },
        { points: oval(17, -27, 16, 11), color: "#8fd0a0" },
        { points: oval(0, -10, 4.2, 3.6), color: C.road, tone: 0 },
      ],
      paths: [
        {
          points: [
            [1, 22],
            [0, 8],
            [0, -2],
            [0, -10],
          ],
          width: 3.2,
        },
        {
          points: [
            [0, -10],
            [-5, -13],
            [-9.5, -16],
            [-13, -21.5],
          ],
          width: 2.6,
        },
        {
          points: [
            [0, -10],
            [3.4, -13.4],
            [6.4, -17.4],
            [12, -20.6],
            [18, -22],
            [24, -23.4],
          ],
          width: 2.6,
        },
        {
          points: [
            [11, -20.2],
            [13.4, -23.6],
            [14.8, -28.8],
          ],
          width: 2.2,
        },
      ],
    }),
  );
  s.add(K.fractionHouse(PLACES.fractions, -0.22));
  s.add(K.windowTower(PLACES.tower, -0.36));
  s.add(K.warehouse(PLACES.division, -0.6));
  s.add(K.shapeTown(PLACES.geometry, 0.4));
  // The pier of the division harbour
  s.add(box(3, 0.3, 11, mat(C.wood, 0.12), [42, -0.1, -12], [0, -1.0, 0]));
  s.add(K.boat([46, -0.55, -7], -0.5, C.coral, 1), K.boat([48.5, -0.55, -13], -0.4, C.sun, 1));
  // Signpost at the fork
  const post = group([-1.6, 0, -11.8]);
  post.add(cyl(0.13, 0.16, 3.6, 6, mat(C.woodDark, 0.4), [0, 1.8, 0]));
  post.add(K.signBox(2.7, 0.72, 0.16, C.coral, words("חשבון", 58, "#fff"), [1.5, 3.1, 0.1], [0, -0.16, 0]));
  post.add(
    K.signBox(2.9, 0.72, 0.16, C.purple, words("גאומטריה", 54, "#fff"), [-1.62, 2.3, 0.1], [0, 0.16, 0]),
  );
  s.add(post);
  const r = K.random(11);
  const blocked = [
    [-13.5, -26, 13],
    [5.6, -23, 7.5],
    [15.5, -31, 7.5],
    [26, -27, 9.5],
    [0, -10, 5.5],
  ];
  for (let i = 0; i < trees; i++) {
    const x = 4 + (r() - 0.5) * 76;
    const z = -20 + (r() - 0.5) * 76;
    const kind = r() < 0.5 ? 0 : r() < 0.5 ? 1 : 2;
    const size = 0.8 + r() * 0.55;
    if (!inside(x - 4, z + 20, 37)) continue;
    if (z > -26 && z < 14 && x > -16 - (z + 10) * 0.5 && x < 24 - (z + 10) * 0.8) continue;
    if (Math.abs(x) < 6) continue;
    if (blocked.some(([a, b, q]) => inside(x - a, z - b, q))) continue;
    s.add(r() < 0.16 ? K.rock(x, z, size * 1.2) : K.tree(x, z, kind, size));
  }
  for (let i = 0; i < 60; i++) {
    const x = (r() - 0.5) * 34;
    const z = 6 - r() * 22;
    if (Math.abs(x) > 2.4) s.add(K.tuft(x, z, 0.8 + r() * 0.6));
  }
  if (mountains) {
    for (const [x, z, q, h] of [
      [-150, -170, 34, 40],
      [-86, -205, 40, 50],
      [-22, -230, 36, 36],
      [66, -215, 42, 52],
      [140, -180, 36, 38],
    ])
      s.add(K.mountain(x, z, q, h));
  }
  if (future) {
    s.add(
      K.futureIslet([-42, 0, -84], "abc"),
      K.futureIslet([2, 0, -92], "book"),
      K.futureIslet([52, 0, -84], "globe"),
    );
  }
  const spots = [];
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2;
    const q = 48 + r() * 45;
    spots.push([4 + Math.cos(a) * q, -20 + Math.sin(a) * q, 0.9 + r() * 0.9]);
  }
  s.add(K.waves(spots));
  return s;
}

const lamp = (s, o) => {
  K.light(s, o);
  return s;
};

export const scenes = {
  // 1. Arriving from the air
  login() {
    const s = world({ trees: 80 });
    const who = [-2.4, 21, 11];
    s.add(K.explorer([who[0], who[1] - 2.2, who[2]], Math.PI - 0.25, "glide", 1.1));
    s.add(K.glider([who[0], who[1] + 0.55, who[2] - 0.2], Math.PI - 0.25, 1.15));
    s.add(
      K.cloud(-30, 25, -60, 3.4),
      K.cloud(28, 27, -78, 4),
      K.cloud(6, 33, -110, 4.5),
      K.cloud(-20, 12, -20, 1.5),
    );
    lamp(s, { span: 52, focus: [4, 0, -18] });
    return {
      s,
      views: {
        phone: { from: [-1.6, 27, 31], to: [0.6, 12, -12], fov: 50, shift: [0, 0.05] },
        wide: { from: [-2, 28, 28], to: [1, 9.5, -12], fov: 46, shift: [-0.19, 0.02] },
      },
    };
  },
  // 2. The world
  world() {
    const s = world();
    s.add(K.explorer([0.3, 0, -3.4], Math.PI - 0.1, "run"));
    s.add(K.cloud(-26, 27, -70, 3), K.cloud(34, 30, -80, 3.6), K.cloud(2, 35, -96, 3));
    lamp(s, { span: 46, focus: [6, 0, -16] });
    return {
      s,
      views: {
        phone: { from: [0.6, 6.2, 10.5], to: [3, 4.1, -14], fov: 42 },
        tall: { from: [0.6, 9, 17], to: [1.4, 3, -14], fov: 76, shift: [0, 0] },
        wide: { from: [0.6, 6.8, 12.5], to: [3.4, 4.6, -14], fov: 50 },
      },
      marks: {
        geometry: [-14.2, 8.6, -26],
        fractions: [5.6, 11.2, -23],
        tower: [15.5, 13.6, -32],
        division: [24.2, 6, -28],
        abc: [-42, 8.5, -84],
        book: [2, 6.8, -92],
        globe: [52, 8, -84],
      },
    };
  },
  // 3. The island from above
  map() {
    const s = world({ trees: 120, future: false, mountains: false });
    s.fog = null;
    s.add(
      K.futureIslet([-47, 0, -58], "abc"),
      K.futureIslet([5, 0, -78], "book"),
      K.futureIslet([57, 0, -56], "globe"),
    );
    s.add(K.explorer([0, 0, 4], Math.PI, "stand", 1.9));
    const path = [
      [1, 5, 4],
      [10, 9, 4],
      [18, 12, -4],
      [21, 13, -16],
      [17, 13, -28],
    ];
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    for (let i = 1; i < 15; i++) {
      const p = curve.getPoint(i / 15);
      if (i > 5 && i < 9) continue;
      const d = ball(
        0.34,
        mat(C.white, 0.85, { emissive: "#ffffff", emissiveIntensity: 0.7 }),
        [p.x, p.y, p.z],
        1,
      );
      d.castShadow = false;
      s.add(d);
    }
    const g = curve.getPoint(0.46);
    s.add(
      K.glider([g.x, g.y + 0.8, g.z], Math.PI - 0.5, 1.7),
      K.explorer([g.x, g.y - 3, g.z], Math.PI - 0.5, "glide", 1.5),
    );
    lamp(s, { span: 62, focus: [4, 0, -20], power: 2.3 });
    return {
      s,
      views: {
        phone: {
          from: [4, 80, 46],
          to: [4, 0, -28],
          fov: 40,
          shift: [-0.19, -0.02],
          fade: [170, 420],
          thin: 0.62,
        },
        wide: {
          from: [4, 82, 46],
          to: [4, 0, -28],
          fov: 48,
          shift: [-0.15, 0],
          fade: [170, 420],
          thin: 0.62,
        },
      },
      marks: {
        geometry: [-13.5, 9, -26],
        fractions: [5.6, 10.8, -23],
        tower: [15.5, 13.5, -32],
        division: [25.5, 8, -28],
        abc: [-47, 7, -58],
        book: [5, 4, -78],
        globe: [57, 7.5, -56],
        me: [0, 5, 4],
      },
    };
  },
  // 4. At the door
  door() {
    const s = new THREE.Scene();
    K.sky(s);
    s.add(
      K.island(46, {
        center: [0, -8],
        patches: [
          {
            points: [
              [-6.5, 5.5],
              [6.5, 5.5],
              [5.4, -2],
              [-5.4, -2],
            ],
            color: "#d9c79a",
            tone: 0.02,
          },
        ],
        paths: [
          {
            points: [
              [1.5, 24],
              [0.8, 14],
              [0, 8],
              [0, 3],
            ],
            width: 3,
          },
        ],
      }),
    );
    s.add(K.fractionHouse([0, 0, -3], 0));
    s.add(K.explorer([0.5, 0, 4.2], Math.PI - 0.05, "stand"));
    for (const [x, z, k, q] of [
      [-7.5, -3, 0, 1.2],
      [-9.5, 0.5, 1, 1],
      [7.6, -4, 2, 1.2],
      [9.6, 0, 0, 1.15],
      [-12, -6, 2, 1.2],
      [12.5, -5, 1, 1.2],
      [-15, 1, 0, 1.1],
      [16, -1, 2, 1.1],
      [-19, -8, 1, 1.3],
      [20, -9, 0, 1.3],
      [-7, -14, 0, 1.4],
      [8, -15, 1, 1.3],
      [-24, -3, 0, 1.2],
      [25, -4, 1, 1.2],
    ])
      s.add(K.tree(x, z, k, q));
    // Planks in three sizes lean by the door
    for (const [x, h, c, t] of [
      [-4.6, 2.6, C.coral, 0],
      [-5.05, 1.75, C.sun, 0.25],
      [-5.5, 1.3, C.teal, 0],
    ])
      s.add(box(0.36, h, 0.2, mat(c, t), [x, h / 2, 0.3], [-0.16, 0, 0]));
    s.add(
      K.rock(4.9, 1.2, 0.8),
      K.windowTower([27, 0, -26], -0.4),
      K.mountain(-80, -170, 34, 42),
      K.mountain(52, -190, 38, 44),
    );
    for (const [x, z] of [
      [-3, 4.6],
      [3.2, 5.4],
      [-4.8, 6.2],
      [5.6, 4],
      [-2.6, 7.6],
      [2.7, 8.4],
      [6.6, 7],
    ])
      s.add(K.tuft(x, z, 1));
    s.add(K.cloud(-20, 20, -50, 2.4), K.cloud(20, 24, -60, 2.8));
    lamp(s, { span: 26, focus: [0, 0, -2], at: [10, 22, 20] });
    return {
      s,
      views: {
        phone: { from: [1.2, 3.6, 14.2], to: [0, 4.7, -3], fov: 43, shift: [-0.22, 0.03] },
        wide: { from: [1.2, 3.8, 16.5], to: [0, 4.7, -3], fov: 46, shift: [-0.2, 0.02] },
      },
    };
  },
  // 5. Fractions: a half is split into two quarters
  fractions() {
    const s = yard();
    const U = 2.05; // the length of one quarter
    const top = 3.35;
    // The frame with four equal places
    s.add(box(U * 4 + 0.7, 0.24, 1, mat(C.woodDark, 0.4), [0, top - 0.78, -1.6]));
    for (const k of [-1, 1])
      s.add(box(0.26, top, 0.5, mat(C.woodDark, 0.4), [k * (U * 2 + 0.12), top / 2 - 0.3, -1.6]));
    for (let i = 0; i < 4; i++) {
      const x = -U * 1.5 + i * U;
      const m = i === 0 ? mat("#ffffff", 0) : mat("#ffffff", 0);
      for (const [w, h, dx, dy] of [
        [U - 0.06, 0.07, 0, 0.64],
        [0.07, 1.28, -U / 2 + 0.05, 0],
        [0.07, 1.28, U / 2 - 0.05, 0],
      ])
        s.add(box(w, h, 0.12, m, [x + dx, top + dy, -1.6]));
      s.add(box(U - 0.14, 1.2, 0.06, mat("#2f6f63", 0.1), [x, top, -1.95]));
    }
    s.add(K.signBox(U - 0.16, 1.18, 0.62, C.teal, K.fractionLabel(1, 4, "#fff"), [U * 1.5, top, -1.55]));
    // The half, split in the middle on two stumps
    const y = 1.25;
    for (const x of [-2.1, 2.1])
      s.add(cyl(0.72, 0.82, 0.72, 9, mat(C.wood, 0.18), [x * 0.62 + 0.4, 0.36, 2.2]));
    for (const k of [-1, 1])
      s.add(
        K.signBox(
          U - 0.1,
          1.05,
          0.7,
          C.coral,
          K.fractionLabel(1, 4, "#fff"),
          [0.4 + k * (U / 2 + 0.2), y, 2.2],
          [0, 0, k * 0.07],
        ),
      );
    s.add(K.axe([0.42, 2.5, 2.35], [0, -0.1, -2.55], 1.25));
    for (const [a, b, c] of [
      [-0.15, 2.15, 0.2],
      [0.95, 2.3, 0.5],
      [0.1, 2.0, 0.9],
      [0.8, 1.9, -0.4],
    ])
      s.add(box(0.16, 0.06, 0.09, mat(C.coral, 0.2), [a, b, 2.5], [c, c, c * 2]));
    s.add(K.explorer([-2.15, 0, 3.0], Math.PI * 0.62, "chop", 1.05));
    lamp(s, { span: 18, focus: [0, 0, 0], at: [7, 18, 15] });
    return {
      s,
      views: {
        phone: { from: [0.3, 3.9, 11.6], to: [0.1, 2.15, 0], fov: 39, shift: [-0.17, 0.02] },
        wide: { from: [0.3, 4.2, 14], to: [0.1, 2.2, 0], fov: 43, shift: [-0.16, 0.06] },
      },
      marks: { split: [0.4, -0.35, 2.2], place: [0, top + 1, -1.6] },
    };
  },
  // 6. The multiplication table: 4 floors with 6 windows on each
  table() {
    const s = yard(false);
    s.add(K.windowTower([0, 0, -6.5], 0, { rows: 4, cols: 6, w: 9.6, sign: null, glow: (r) => r === 3 }));
    s.add(K.explorer([-3.1, 0, -1.6], Math.PI - 0.5, "point"));
    lamp(s, { span: 20, focus: [0, 0, -4], at: [8, 20, 18] });
    return {
      s,
      views: {
        phone: { from: [0, 4.4, 13], to: [0, 4.6, -6], fov: 38, shift: [-0.2, -0.02] },
        wide: { from: [0, 4.4, 14.5], to: [0, 4.6, -6], fov: 45, shift: [-0.18, 0.02] },
      },
      marks: Object.fromEntries([0, 1, 2, 3].map((r) => [`f${r}`, [4.9, 2.9 + r * 1.75, -4.4]])),
    };
  },
  // 7. Long division: 72 crates shared between 3 boats
  division() {
    const s = new THREE.Scene();
    K.sky(s);
    const w = K.mesh(
      new THREE.PlaneGeometry(600, 600),
      mat(C.water, 0.02),
      [0, -0.7, -200],
      [-Math.PI / 2, 0, 0],
    );
    w.castShadow = false;
    s.add(w);
    s.add(box(26, 1.3, 9, mat(C.wood, 0.05), [0, -0.65, 6.4]));
    for (let i = 0; i < 13; i++) s.add(box(0.05, 0.02, 9, mat(C.woodDark, 0.8), [-12 + i * 2, 0.02, 6.4]));
    const ten = (x, y, z) => crate(1.15, "#ef8f3c", [x, y, z], words("10", 78, "#14323a"), 0.02);
    for (let i = 0; i < 3; i++) {
      const x = -5 + i * 5;
      s.add(K.boat([x, -0.35, -1.2], 0, [C.teal, C.purple, C.blue][i], 0.92, [0.12, 0.4, 0.25][i]));
      s.add(ten(x - 0.66, 1.2, -1.2), ten(x + 0.66, 1.2, -1.2));
    }
    // The ten that was left over, opened, and its 10 ones beside the 2 that were there: 12
    for (let i = 0; i < 12; i++) {
      const fresh = i >= 2;
      s.add(
        crate(
          0.62,
          fresh ? "#ffd257" : "#fff0bf",
          [-2.3 + (i % 6) * 0.78, 0.33 + (i < 6 ? 0 : 0.64), 3.5],
          words("1", 42, "#14323a"),
          0,
        ),
      );
    }
    s.add(box(1.25, 0.1, 1.25, mat("#ef8f3c", 0.1), [-4.8, 0.08, 4.4], [0, 0.3, 0]));
    s.add(box(1.25, 1.05, 0.1, mat("#ef8f3c", 0.25), [-4.8, 0.52, 3.75], [-0.35, 0.3, 0]));
    s.add(box(0.1, 0.9, 1.25, mat("#ef8f3c", 0.15), [-4.05, 0.42, 4.2], [0, 0.3, -0.5]));
    s.add(K.explorer([3.5, 0, 6.3], -Math.PI * 0.76, "point", 0.95));
    s.add(
      K.waves([
        [-9, -4, 1],
        [-2, -5, 1],
        [6, -4.6, 1],
        [10, -8, 1.2],
        [-7, -10, 1.2],
        [2, -12, 1.4],
        [13, -3, 1],
        [-13, -2, 1],
        [-2.4, -3.2, 0.7],
        [8, -14, 1.4],
        [-14, -14, 1.4],
      ]),
    );
    s.add(K.mountain(-70, -190, 34, 34), K.mountain(6, -220, 38, 44), K.mountain(80, -190, 34, 34));
    s.add(K.cloud(-20, 17, -60, 2.4), K.cloud(22, 20, -70, 2.8));
    lamp(s, { span: 18, focus: [0, 0, 1], at: [6, 18, 14] });
    return {
      s,
      views: {
        phone: { from: [0, 5.1, 15.6], to: [0, 1.9, 0], fov: 39, shift: [-0.19, 0.02] },
        wide: { from: [0, 5.4, 17.6], to: [0, 2.1, 0], fov: 43, shift: [-0.17, 0.04] },
      },
      marks: { b0: [-5, 2.2, -1.2], b1: [0, 2.2, -1.2], b2: [5, 2.2, -1.2], ones: [0, 1.5, 3.5] },
    };
  },
  // 8. Geometry: which roof is an obtuse triangle?
  geometry() {
    const s = yard(false);
    const house = (x, pts, wall, roof, tone, w) => {
      const g = group([x, 0, -7]);
      g.add(box(w, 2.7, 3.4, mat(wall, 0), [0, 1.35, 0]));
      g.add(slab(pts, 3.7, mat(roof, tone), [0, 2.75, 0]));
      const edge = mat("#fff7e0", 0);
      for (let i = 0; i < 3; i++) {
        const [a, b] = [pts[i], pts[(i + 1) % 3]];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        g.add(
          box(
            len,
            0.13,
            0.12,
            edge,
            [(a[0] + b[0]) / 2, 2.75 + (a[1] + b[1]) / 2, 1.9],
            [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])],
          ),
        );
      }
      g.add(box(0.95, 1.65, 0.12, mat(C.woodDark, 0.55), [0, 0.83, 1.74]));
      for (const k of [-1, 1])
        if (w > 3.4) g.add(box(0.72, 0.72, 0.12, mat("#7fd0e6", 0.2), [k * w * 0.32, 1.65, 1.74]));
      s.add(g);
    };
    house(
      -6.4,
      [
        [-1.9, 0],
        [1.9, 0],
        [-1.9, 3.1],
      ],
      "#f7ecd2",
      C.blue,
      0.1,
      3.8,
    );
    house(
      0,
      [
        [-1.65, 0],
        [1.65, 0],
        [0, 3.1],
      ],
      "#fbe3da",
      C.coral,
      0.03,
      3.3,
    );
    house(
      6.7,
      [
        [-3, 0],
        [3, 0],
        [0.2, 1.55],
      ],
      "#e6e0fa",
      C.purple,
      0.22,
      6,
    );
    const b = ball(0.3, mat(C.sun, 0.03), [2.6, 2.45, 0.9], 2);
    s.add(b);
    s.add(K.explorer([2.05, 0, 1.2], Math.PI - 0.45, "throw", 0.95));
    lamp(s, { span: 20, focus: [0, 0, -4], at: [6, 20, 18] });
    return {
      s,
      views: {
        phone: { from: [0.2, 3.6, 12.5], to: [0.2, 3.4, -7], fov: 41, shift: [-0.05, -0.05] },
        wide: { from: [0.2, 3.7, 14.6], to: [0.2, 3.2, -7], fov: 42, shift: [0, -0.02] },
      },
      marks: {
        h0: [-6.4, 0, -5],
        h1: [0, 0, -5],
        h2: [6.7, 0, -5],
        ball: [2.6, 2.45, 0.9],
        roof: [6.9, 3.35, -5],
      },
    };
  },
  // 9. The personal area: a small room of your own on the island
  mine() {
    const s = new THREE.Scene();
    K.sky(s);
    s.add(K.island(30, { center: [0, -6] }));
    s.add(cyl(4.6, 4.8, 0.3, 26, mat(C.wood, 0.06), [0, 0.15, 0]));
    s.add(cyl(1.35, 1.5, 0.42, 20, mat(C.sun, 0.03), [0, 0.5, 0.6]));
    // Shelves
    for (const k of [-1, 1]) {
      s.add(box(0.2, 5, 0.9, mat(C.woodDark, 0.35), [k * 4.1, 2.75, -2.3]));
      s.add(box(0.2, 5, 0.9, mat(C.woodDark, 0.35), [k * 1.45, 2.75, -2.3]));
      for (const y of [0.5, 2.05, 3.6, 5.2]) s.add(box(2.8, 0.16, 1, mat(C.wood, 0.1), [k * 2.78, y, -2.3]));
    }
    s.add(K.gate([0, 0, -2.5], 0, "האזור שלי", C.teal, "#fff", 2.4, 66));
    const put = (name, x, y, q = 0.62) => {
      const t = thing(name);
      t.position.set(x, y, -2.2);
      t.scale.setScalar(q);
      s.add(t);
    };
    put("cup", -3.4, 3.7), put("coin", -2.15, 3.7), put("quarter", 2.15, 3.7), put("card", 3.4, 3.7);
    put("triangle", -3.4, 2.15), put("boat", -2.15, 2.15), put("tower", 2.15, 2.15), put("coin", 3.4, 2.15);
    put("card", -2.78, 0.6);
    s.add(K.explorer([0, 0.71, 0.6], 0.12, "cheer", 1.15));
    for (const [x, z, k] of [
      [-7, -4, 0],
      [7.2, -4.4, 1],
      [-9.5, -1, 2],
      [9.8, -1.5, 0],
      [-12, -7, 1],
      [12.4, -7, 2],
      [-5.4, -8, 2],
      [5.6, -9, 0],
    ])
      s.add(K.tree(x, z, k, 1.15));
    s.add(
      K.cloud(-13, 13, -34, 1.7),
      K.cloud(14, 15, -40, 2),
      K.mountain(-40, -120, 30, 42),
      K.mountain(34, -130, 34, 50),
    );
    lamp(s, { span: 16, focus: [0, 0, 0], at: [5, 16, 14] });
    return {
      s,
      views: {
        phone: { from: [0, 4.4, 21], to: [0, 2.8, -1], fov: 53, shift: [0, 0.215] },
        wide: { from: [0, 3.8, 12.5], to: [0, 2.9, -1], fov: 40, shift: [-0.22, 0] },
      },
    };
  },
};

/** A clearing with trees behind it, where the games take place. */
function yard(path = true) {
  const s = new THREE.Scene();
  K.sky(s);
  s.add(
    K.island(60, {
      center: [0, -14],
      paths: path
        ? [
            {
              points: [
                [-14, 8],
                [-5, 5],
                [5, 4.4],
                [16, 7],
              ],
              width: 3,
            },
          ]
        : [],
    }),
  );
  const r = K.random(5);
  for (let i = 0; i < 70; i++) {
    const x = (r() - 0.5) * 90;
    const z = -13 - r() * 38;
    if (!inside(x, z + 14, 52)) continue;
    s.add(K.tree(x, z, Math.floor(r() * 3), 1 + r() * 0.6));
  }
  for (let i = 0; i < 26; i++) s.add(K.tuft((r() - 0.5) * 24, 6 - r() * 11, 0.9));
  s.add(K.mountain(-90, -170, 34, 38), K.mountain(-8, -210, 38, 44), K.mountain(84, -180, 36, 38));
  s.add(K.cloud(-20, 17, -52, 2.2), K.cloud(20, 20, -60, 2.6));
  return s;
}

/** Things to collect. An example set, to show the idea. */
export function thing(name) {
  const g = group();
  const gold = mat(C.sun, 0.03);
  const face = (y, z, d = 0.17) => {
    for (const k of [-1, 1]) g.add(ball(0.075, mat("#14323a", 1), [k * d, y, z], 1));
    g.add(box(0.22, 0.05, 0.05, mat("#14323a", 1), [0, y - 0.2, z]));
  };
  const foot = () => g.add(cyl(0.42, 0.52, 0.16, 12, mat(C.navy, 0.55), [0, 0.08, 0]));
  if (name === "cup") {
    foot();
    g.add(cyl(0.09, 0.13, 0.4, 8, gold, [0, 0.35, 0]), cyl(0.55, 0.26, 0.72, 12, gold, [0, 0.9, 0]));
    for (const k of [-1, 1])
      g.add(K.mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 14), gold, [k * 0.55, 0.95, 0]));
  } else if (name === "coin") {
    g.add(cyl(0.66, 0.66, 0.16, 22, gold, [0, 0.72, 0], [Math.PI / 2, 0, 0]));
    const star = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const q = i % 2 ? 0.19 : 0.42;
      star.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    g.add(slab(star, 0.1, mat("#e08c12", 0.55), [0, 0.72, 0.1]));
  } else if (name === "card") {
    g.add(box(1.06, 1.45, 0.09, mat(C.white, 0), [0, 0.76, 0], [-0.08, 0, 0]));
    g.add(box(0.9, 1.28, 0.05, mat("#8fd0e8", 0.03), [0, 0.76, 0.04], [-0.08, 0, 0]));
    g.add(
      slab(
        [
          [-0.3, 0],
          [0.3, 0],
          [0, 0.5],
        ],
        0.08,
        mat(C.coral, 0.12),
        [0, 0.62, 0.1],
        [-0.08, 0, 0],
      ),
    );
    g.add(box(0.6, 0.08, 0.05, mat(C.navy, 0.8), [0, 0.38, 0.1], [-0.08, 0, 0]));
  } else if (name === "quarter") {
    const pts = [[0, 0]];
    for (let i = 0; i <= 8; i++)
      pts.push([
        Math.cos(Math.PI / 4 + (i / 8) * (Math.PI / 2)) * 1.35,
        Math.sin(Math.PI / 4 + (i / 8) * (Math.PI / 2)) * 1.35,
      ]);
    g.add(slab(pts, 0.42, mat(C.coral, 0.04), [0, 0.08, 0]));
    face(0.98, 0.24);
  } else if (name === "triangle") {
    g.add(
      slab(
        [
          [-0.72, 0],
          [0.72, 0],
          [0, 1.4],
        ],
        0.42,
        mat(C.purple, 0.12),
        [0, 0.06, 0],
      ),
    );
    face(0.62, 0.24, 0.15);
  } else if (name === "boat") {
    const b = K.boat([0, 0.25, 0], -0.35, C.teal, 0.32, 0.2);
    g.add(
      b,
      crate(0.42, "#ef8f3c", [-0.16, 0.8, 0], words("10", 30)),
      crate(0.42, "#ef8f3c", [0.32, 0.8, 0.15], words("10", 30)),
    );
  } else if (name === "tower") {
    const t = K.windowTower([0, 0, 0], -0.3, { rows: 3, cols: 3, w: 4 });
    t.scale.setScalar(0.155);
    g.add(t);
  } else if (name === "compass") {
    g.add(cyl(0.68, 0.68, 0.2, 20, mat("#e9eef2", 0), [0, 0.74, 0], [Math.PI / 2, 0, 0]));
    g.add(
      slab(
        [
          [-0.13, 0],
          [0.13, 0],
          [0, 0.5],
        ],
        0.07,
        mat(C.coral, 0.6),
        [0, 0.74, 0.13],
        [0, 0, -0.5],
      ),
    );
    g.add(
      slab(
        [
          [-0.13, 0],
          [0.13, 0],
          [0, -0.5],
        ],
        0.07,
        mat(C.navy, 0.1),
        [0, 0.74, 0.13],
        [0, 0, -0.5],
      ),
    );
  }
  return g;
}
export function thingScene(name) {
  const s = new THREE.Scene();
  const t = thing(name);
  s.add(t);
  s.add(new THREE.HemisphereLight("#ffffff", "#9fb4c4", 2));
  const sun = new THREE.DirectionalLight("#fff3d6", 2);
  sun.position.set(2, 4, 5);
  s.add(sun);
  return { s, view: { from: [0.35, 1.35, 4.6], to: [0, 0.76, 0], fov: 23 } };
}
