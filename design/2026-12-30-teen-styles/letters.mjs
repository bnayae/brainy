// Six ways to write "brainy". Every letter is drawn here from its own strokes, so there is no font and no licence.
import { band, glow, layer, lin, line, path, rad, save, sheet, stamp, taper, through } from "./pen.mjs";

const K = +(process.argv[2] ?? 1),
  W = 1200,
  H = 600;
let seed = 11;
const R = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const BONES = {
  b: ["M0 -50 V100 H48 L60 88 V12 L48 0 H0", 60],
  r: ["M0 117 V0 H50", 44],
  a: ["M2 0 H48 L60 12 V117 M60 100 H12 L0 88 V62 L12 50 H60", 60],
  i: ["M0 -17 V117", 0],
  n: ["M0 117 V0 H48 L60 12 V117", 60],
  y: ["M0 -17 V88 L12 100 H60 M60 -17 V138 L48 150 H2", 60],
};
const WORD = "brainy",
  advance = (gap) => {
    let x = 0;
    const o = [];
    for (const c of WORD) {
      o.push([c, x]);
      x += BONES[c][1] + gap - (c === "r" ? 9 : 0);
    }
    return [o, x - gap];
  };
const each = (g, gap, fn) => {
  const [o] = advance(gap);
  for (const [c, x] of o) {
    g.save();
    g.translate(x, 0);
    fn(c, path(BONES[c][0]));
    g.restore();
  }
};
const centre = (g, gap, k, y = 300, skew = 0, rot = 0) => {
  const w = advance(gap)[1];
  g.translate(W / 2, y);
  g.rotate(rot);
  g.transform(1, 0, skew, 1, 0, 0);
  g.scale(k, k);
  g.translate(-w / 2, -50);
};
const over = (g, l, fn) => {
  const m = layer(l);
  fn(m);
  m.save();
  m.setTransform(1, 0, 0, 1, 0, 0);
  m.globalCompositeOperation = "destination-in";
  m.drawImage(l.canvas, 0, 0);
  m.restore();
  stamp(l, m);
};
const T = {};
// A. Block: heavy letters that lean forward, with real depth
T.block = (g, bg = true) => {
  if (bg) {
    g.fillStyle = lin(g, 0, 0, W, H, [0, "#3a12c9"], [1, "#7a1fe0"]);
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,.06)";
    for (let i = -4; i < 14; i++) g.fill(path(`M${i * 130} 0 l60 0 l-160 600 l-60 0 Z`));
  }
  const dot = (l, col, w) => {
      l.fillStyle = col;
      const x = advance(47)[0][3][1];
      l.fillRect(x - 17 - w, -62 - w, 34 + 2 * w, 28 + 2 * w);
    },
    st = (l, col, w) => {
      l.lineJoin = "bevel";
      l.lineCap = "butt";
      l.strokeStyle = col;
      l.lineWidth = w;
      each(l, 47, (c, p) => {
        l.stroke(p);
      });
    };
  const l = layer(g);
  l.save();
  centre(l, 47, 1.74, 272, -0.2, -0.045);
  for (let i = 26; i >= 0; i--) {
    l.save();
    l.translate(i * 0.55, i * 0.95);
    l.lineJoin = "miter";
    l.lineCap = "square";
    l.strokeStyle = "#120a33";
    l.lineWidth = 52;
    each(l, 47, (c, p) => l.stroke(p));
    dot(l, "#120a33", 9);
    l.restore();
  }
  for (let i = 17; i >= 1; i--) {
    l.save();
    l.translate(i * 0.55, i * 0.95);
    st(l, i > 1 ? "#ff2f6e" : "#ff2f6e", 34);
    dot(l, "#ff2f6e", 0);
    l.restore();
  }
  const f = layer(g);
  f.setTransform(l.getTransform());
  st(f, "#fff", 34);
  dot(f, "#19e6ff", 0);
  over(g, f, (m) => {
    m.setTransform(l.getTransform());
    m.fillStyle = "#ffd21f";
    m.fill(path("M-60 58 L520 38 L520 200 L-60 200 Z"));
    m.fillStyle = "#ff9a1f";
    m.fill(path("M-60 112 L520 92 L520 200 L-60 200 Z"));
    const x = advance(47)[0][3][1];
    m.fillStyle = "#19e6ff";
    m.fillRect(x - 20, -70, 40, 38);
  });
  l.restore();
  stamp(l, f);
  stamp(g, l);
};
// B. Tag: a wide marker, one breath
T.tag = (g, bg = true) => {
  if (bg) {
    g.fillStyle = "#e9e6df";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(90,80,110,${R() * 0.1})`;
      g.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 3);
    }
    g.fillStyle = "#19c8b8";
    g.fill(path("M60 170 L1130 90 L1150 330 L90 440 Z"));
  }
  const nib = (P, w = 24, thin = 5, ang = -0.75) => {
    const Q = through(P, 16),
      L_ = [],
      R_ = [];
    Q.forEach((p) => {
      const c = (Math.cos(ang) * w) / 2,
        s = (Math.sin(ang) * w) / 2;
      L_.push([p[0] - c, p[1] - s]);
      R_.push([p[0] + c, p[1] + s]);
    });
    const o = [];
    for (let i = 0; i < Q.length - 1; i++) o.push(`M${L_[i]} L${R_[i]} L${R_[i + 1]} L${L_[i + 1]} Z`);
    return [path(o.join(" ")), thin];
  };
  const S = [
    [
      [8, -78],
      [2, 0],
      [-10, 96],
    ],
    [
      [-6, 72],
      [18, 30],
      [52, 24],
      [62, 56],
      [40, 92],
      [-8, 98],
    ],
    [
      [104, 22],
      [100, 60],
      [92, 100],
    ],
    [
      [98, 62],
      [114, 30],
      [150, 18],
    ],
    [
      [222, 34],
      [186, 20],
      [158, 58],
      [170, 94],
      [204, 82],
      [228, 28],
    ],
    [
      [228, 28],
      [216, 80],
      [240, 92],
    ],
    [
      [272, 24],
      [264, 64],
      [262, 98],
    ],
    [
      [270, -22],
      [292, -46],
    ],
    [
      [318, 22],
      [312, 62],
      [304, 100],
    ],
    [
      [310, 66],
      [334, 26],
      [364, 30],
      [358, 70],
      [352, 100],
    ],
    [
      [406, 20],
      [398, 66],
      [424, 84],
      [456, 60],
      [470, 14],
    ],
    [
      [470, 14],
      [452, 100],
      [400, 158],
      [300, 170],
      [140, 150],
      [-20, 152],
      [-96, 176],
    ],
  ];
  const draw = (l, col, grow) => {
    l.lineJoin = l.lineCap = "round";
    l.strokeStyle = l.fillStyle = col;
    for (const P of S) {
      const [p, t] = nib(P);
      l.lineWidth = t + grow;
      l.stroke(p);
      l.fill(p);
    }
    for (const [x, y, h] of [
      [-8, 100, 60],
      [262, 98, 44],
      [352, 100, 66],
      [90, 150, 36],
    ]) {
      l.lineWidth = 5 + grow;
      l.stroke(path(`M${x} ${y} V${y + h}`));
      l.beginPath();
      l.arc(x, y + h, 4.4 + grow / 2, 0, 7);
      l.fill();
    }
  };
  const l = layer(g);
  l.save();
  l.translate(262, 262);
  l.rotate(-0.09);
  l.scale(1.62, 1.62);
  if (!bg) draw(l, "#fff", 16);
  draw(l, "#14102b", 0);
  l.restore();
  stamp(g, l);
  g.save();
  g.translate(262, 262);
  g.rotate(-0.09);
  g.scale(1.62, 1.62);
  g.fillStyle = "#ff2f6e";
  for (const [x, y] of [
    [492, -34],
    [520, -52],
    [508, -8],
  ]) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.75);
    g.fillRect(-15, -4, 30, 8);
    g.restore();
  }
  g.restore();
};
// C. Blade: strokes that end in a point, one cut through all of them
T.blade = (g, bg = true) => {
  if (bg) {
    g.fillStyle = "#0c0a18";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      const y = R() * H,
        x = R() * W,
        L_ = 80 + R() * 500;
      g.fillStyle = R() < 0.25 ? "#ff2447" : "rgba(255,255,255,.18)";
      g.fill(path(`M${x} ${y} L${x + L_} ${y - L_ * 0.12} L${x} ${y + 2 + R() * 4} Z`));
    }
  }
  const B = {
      b: [
        [
          [
            [-4, -78],
            [-2, 104],
          ],
          17,
          0.1,
          1,
        ],
        [
          [
            [-26, 2],
            [44, -4],
            [66, 40],
            [34, 92],
            [-30, 112],
          ],
          13,
          0.2,
          0.55,
        ],
      ],
      r: [
        [
          [
            [0, -10],
            [-4, 126],
          ],
          16,
          0.05,
          0.55,
        ],
        [
          [
            [-22, 40],
            [16, -2],
            [72, -20],
          ],
          13,
          0.5,
          0.45,
        ],
      ],
      a: [
        [
          [
            [70, -14],
            [60, 60],
            [84, 124],
          ],
          16,
          0.05,
          0.6,
        ],
        [
          [
            [66, 10],
            [14, 2],
            [-10, 56],
            [18, 98],
            [70, 70],
          ],
          13,
          0.3,
          0.7,
        ],
      ],
      i: [
        [
          [
            [2, -4],
            [-4, 126],
          ],
          16,
          0.05,
          0.55,
        ],
        [
          [
            [-12, -40],
            [26, -62],
          ],
          12,
          0.4,
          0.5,
        ],
      ],
      n: [
        [
          [
            [0, -12],
            [-4, 126],
          ],
          16,
          0.05,
          0.6,
        ],
        [
          [
            [-16, 44],
            [26, -8],
            [60, 20],
            [56, 136],
          ],
          14,
          0.4,
          0.55,
        ],
      ],
      y: [
        [
          [
            [-6, -16],
            [8, 60],
            [56, 62],
          ],
          14,
          0.05,
          0.7,
        ],
        [
          [
            [74, -34],
            [58, 60],
            [10, 150],
            [-120, 178],
          ],
          17,
          0.08,
          0.4,
        ],
      ],
    },
    X = { b: 0, r: 112, a: 208, i: 330, n: 392, y: 506 };
  const l = layer(g);
  l.save();
  l.translate(226, 250);
  l.rotate(-0.07);
  l.transform(1, 0, -0.2, 1, 0, 0);
  l.scale(1.38, 1.38);
  const go = (q, col, grow) => {
    q.fillStyle = q.strokeStyle = col;
    q.lineWidth = grow;
    q.lineJoin = "miter";
    q.miterLimit = 5;
    for (const c of WORD)
      for (const [P, w, a, b] of B[c]) {
        const p = band(
          P.map(([x, y]) => [x + X[c], y]),
          (t) => w * Math.min(1, a ? (t / a) ** 0.95 : 1, b < 1 ? (1 - t) / (1 - b) : 1),
        );
        if (grow) q.stroke(p);
        q.fill(p);
      }
  };
  go(l, "#ff2447", 22);
  go(l, "#0c0a18", 12);
  l.restore();
  const f = layer(g);
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.save();
  f.scale(K, K);
  f.translate(226, 250);
  f.rotate(-0.07);
  f.transform(1, 0, -0.2, 1, 0, 0);
  f.scale(1.38, 1.38);
  go(f, "#fff", 0);
  f.restore();
  f.save();
  f.setTransform(K, 0, 0, K, 0, 0);
  f.globalCompositeOperation = "destination-out";
  f.fill(path("M120 352 L1120 214 L1120 221 L120 366 Z"));
  f.globalCompositeOperation = "source-atop";
  f.fillStyle = "#ff2447";
  f.fill(path("M120 366 L1120 221 L1120 600 L120 600 Z"));
  f.restore();
  stamp(l, f);
  stamp(g, l);
};
// D. Clean: circles and straight lines, one small triangle
T.clean = (g, bg = true, ink = "#14102b") => {
  if (bg) {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
  }
  const D = {
    b: ["M0 -62 V50 M100 50 A50 50 0 1 1 0 50 A50 50 0 1 1 100 50", 100],
    r: ["M0 116 V50 A50 50 0 0 1 50 0", 46],
    a: ["M100 50 A50 50 0 1 1 0 50 A50 50 0 1 1 100 50 M100 -16 V116", 100],
    i: ["M0 -16 V116", 0],
    n: ["M0 116 V50 A50 50 0 0 1 100 50 V116", 100],
    y: ["M0 -16 V50 A50 50 0 0 0 100 50 V-16 M100 40 V100 A50 50 0 0 1 50 150 H24", 100],
  };
  const l = layer(g);
  l.save();
  l.translate(158, 258);
  l.scale(1.32, 1.32);
  l.lineCap = "butt";
  l.lineJoin = "miter";
  l.lineWidth = 33;
  l.strokeStyle = ink;
  let x = 17,
    xi = 0;
  for (const c of WORD) {
    l.save();
    l.translate(x, 0);
    l.stroke(path(D[c][0]));
    l.restore();
    if (c === "i") xi = x;
    x += D[c][1] + (c === "r" ? 40 : 52);
  }
  l.fillStyle = "#6a22f2";
  l.fill(path(`M${xi - 24} -32 L${xi + 24} -32 L${xi} -74 Z`));
  l.restore();
  stamp(g, l);
};
// E. Spray: a cut stencil on a wall
T.spray = (g, bg = true) => {
  if (bg) {
    g.fillStyle = "#2a2838";
    g.fillRect(0, 0, W, H);
    for (let j = 0; j < 15; j++)
      for (let i = -1; i < 14; i++) {
        const v = R();
        g.fillStyle = `rgb(${46 + v * 16},${42 + v * 14},${58 + v * 16})`;
        g.fillRect(i * 96 + (j & 1) * 48 + 3, j * 42 + 3, 90, 36);
      }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${R() < 0.5 ? "0,0,0" : "255,255,255"},${R() * 0.07})`;
      g.fillRect(R() * W, R() * H, 2, 2);
    }
  }
  const m = layer(g);
  m.save();
  centre(m, 46, 1.76, 272, 0, 0.0);
  m.lineCap = "butt";
  m.lineJoin = "bevel";
  m.lineWidth = 36;
  m.strokeStyle = "#fff";
  each(m, 46, (c, p) => m.stroke(p));
  m.fillStyle = "#fff";
  const xi = advance(46)[0][3][1];
  m.fillRect(xi - 18, -68, 36, 34);
  m.globalCompositeOperation = "destination-out";
  const [o] = advance(46);
  for (const [c, x] of o) {
    const cut = {
      b: [
        [-20, 44, 40, 9],
        [40, 44, 40, 9],
      ],
      r: [[-20, 26, 40, 9]],
      a: [
        [38, 20, 44, 9],
        [24, 80, 9, 40],
      ],
      i: [[-20, 46, 40, 9]],
      n: [
        [-20, 30, 40, 9],
        [40, 60, 40, 9],
      ],
      y: [
        [-20, 44, 40, 9],
        [40, 74, 40, 9],
      ],
    }[c];
    for (const q of cut) m.fillRect(x + q[0], q[1], q[2], q[3]);
  }
  m.restore();
  const l = layer(g);
  l.save();
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.filter = `blur(${26 * K}px)`;
  l.globalAlpha = 0.55;
  l.drawImage(m.canvas, 0, 0);
  l.restore();
  l.save();
  l.globalCompositeOperation = "source-in";
  l.fillStyle = "#c6ff1a";
  l.fillRect(0, 0, W, H);
  l.restore();
  const s = layer(g);
  stamp(s, m);
  s.save();
  s.globalCompositeOperation = "source-in";
  s.fillStyle = lin(s, 0, 100, 0, 520, [0, "#eaff8a"], [0.5, "#c6ff1a"], [1, "#4be08a"]);
  s.fillRect(0, 0, W, H);
  s.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 5200; i++) {
    s.globalAlpha = R() * 0.5;
    s.beginPath();
    s.arc(R() * W, R() * H, R() * 1.8, 0, 7);
    s.fill();
  }
  s.restore();
  stamp(g, l);
  for (let i = 0; i < 1500; i++) {
    const a = R() * 6.28,
      r = 90 + R() * 420;
    g.fillStyle = "#c6ff1a";
    g.globalAlpha = R() * 0.7;
    g.beginPath();
    g.arc(600 + Math.cos(a) * r * 1.15, 300 + Math.sin(a) * r * 0.5, R() * 2.6, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  stamp(g, s);
  for (const [x, y, h] of [
    [196, 442, 66],
    [330, 442, 40],
    [742, 442, 84],
    [1012, 516, 40],
  ]) {
    g.fillStyle = "#8df03a";
    g.fillRect(x, y - 6, 6, h);
    g.beginPath();
    g.arc(x + 3, y + h - 6, 5, 0, 7);
    g.fill();
  }
};
// F. Signal: thin wide letters with parts missing, and light
T.signal = (g, bg = true) => {
  if (bg) {
    g.fillStyle = "#060714";
    g.fillRect(0, 0, W, H);
    g.fillStyle = rad(g, 600, 300, 640, [0, "rgba(90,40,220,.55)"], [1, "rgba(6,7,20,0)"]);
    g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(110,120,255,.13)";
    g.lineWidth = 1.5;
    for (let i = 0; i <= 24; i++) g.stroke(path(`M${i * 50} 0 V600 M0 ${i * 50} H1200`));
  }
  const Z = {
    b: ["M0 -56 V100 H78 L92 86 V14 L78 0 H26", 92],
    r: ["M0 104 V14 L14 0 H66", 62],
    a: ["M4 0 H78 L92 14 V104 M66 100 H14 L0 86 V64 L14 50 H92", 92],
    i: ["M0 24 V104", 0],
    n: ["M0 104 V-4 M26 0 H78 L92 14 V104", 92],
    y: ["M0 -4 V86 L14 100 H66 M92 -4 V134 L78 148 H20", 92],
  };
  const go = (l, col, w, dx = 0) => {
    l.save();
    l.translate(150 + dx, 232);
    l.scale(1.42, 1.42);
    l.lineCap = "butt";
    l.lineJoin = "miter";
    l.strokeStyle = col;
    l.fillStyle = col;
    l.lineWidth = w;
    let x = 10;
    for (const c of WORD) {
      l.save();
      l.translate(x, 0);
      l.stroke(path(Z[c][0]));
      if (c === "i") l.fill(path(`M${-w / 2 - 5} 0 L0 -14 L${w / 2 + 5} 0 L0 14 Z`));
      l.restore();
      x += Z[c][1] + (c === "r" ? 24 : 34);
    }
    l.restore();
  };
  for (const [c, d] of [
    ["#ff2f9a", -7],
    ["#19e6ff", 7],
  ]) {
    g.save();
    g.globalCompositeOperation = "lighter";
    const l = layer(g);
    go(l, c, 15, d);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.filter = `blur(${20 * K}px)`;
    g.drawImage(l.canvas, 0, 0);
    g.filter = "none";
    g.drawImage(l.canvas, 0, 0);
    g.restore();
  }
  go(g, "#ffffff", 14);
};
export const NAMES = ["block", "tag", "blade", "clean", "spray", "signal"],
  TYPE = T;
if (process.argv[1].endsWith("letters.mjs"))
  for (const n of NAMES) {
    const g = sheet(W, H, K);
    T[n](g);
    save(g, `type-${n}.png`);
    const c = sheet(W, H, K);
    T[n](c, false);
    save(c, `cut-${n}.png`);
  }
