import { band, layer, lin, line, path, rad, save, shape, sheet, stamp, taper } from "./pen.mjs";

const Kk = +(process.argv[2] ?? 1),
  W = 1200,
  H = 1500,
  g = sheet(W, H, Kk),
  INK = "#0d0b1f";
g.fillStyle = "#ff2f6e";
g.fillRect(0, 0, W, H);
g.fillStyle = "#e01d5e";
for (let i = -10; i < 30; i++) g.fill(path(`M${i * 110} 0 l55 0 l-420 1500 l-55 0 Z`));
g.fillStyle = "#ffd21f";
g.fill(path("M-20 1010 L1220 760 L1220 1120 L-20 1370 Z"));
g.fillStyle = INK;
g.fill(path("M-20 1370 L1220 1120 L1220 1160 L-20 1410 Z"));
g.fill(path("M-20 1010 L1220 760 L1220 744 L-20 994 Z"));
const L = layer(g);
L.translate(600, 760);
L.scale(0.86, 0.86);
L.lineJoin = "miter";
L.miterLimit = 4;
const P = (pts) => "M" + pts.map((p) => p.join(" ")).join(" L") + " Z",
  M = (pts) => pts.map(([x, y]) => [-x, y]).reverse(),
  both = (pts) => P([...pts, ...M(pts)]);
const two = (pts, a, b, o) => {
  if (a) {
    L.fillStyle = a;
    L.fill(path(P(pts)));
  }
  if (b) {
    L.fillStyle = b;
    L.fill(path(P(M(pts))));
  }
};
const out = [
  [0, -452],
  [120, -470],
  [190, -520],
  [392, -700],
  [430, -470],
  [452, -330],
  [492, -130],
  [470, 90],
  [400, 280],
  [300, 420],
  [330, 520],
  [180, 600],
  [70, 690],
  [0, 720],
];
L.strokeStyle = "#fff";
L.lineWidth = 92;
L.stroke(path(both(out)));
L.strokeStyle = INK;
L.lineWidth = 50;
L.stroke(path(both(out)));
const V = { hi: "#9a5cff", mid: "#6a22f2", lo: "#3c0fae", deep: "#23086e" };
L.fillStyle = V.mid;
L.fill(path(both(out)));
// planes of the hood: light from the left
two(
  [
    [0, -452],
    [120, -470],
    [190, -520],
    [250, -380],
    [120, -300],
    [0, -310],
  ],
  V.mid,
  V.hi,
);
two(
  [
    [190, -520],
    [392, -700],
    [430, -470],
    [452, -330],
    [340, -330],
    [250, -380],
  ],
  V.lo,
  V.hi,
);
two(
  [
    [245, -470],
    [372, -610],
    [398, -440],
    [330, -385],
  ],
  "#ff2f6e",
  "#ff2f6e",
);
two(
  [
    [372, -610],
    [398, -440],
    [330, -385],
    [340, -470],
  ],
  "#b0104a",
  "#d81c5c",
);
two(
  [
    [250, -380],
    [340, -330],
    [452, -330],
    [492, -130],
    [470, 90],
    [370, -60],
    [330, -230],
  ],
  V.lo,
  V.hi,
);
two(
  [
    [470, 90],
    [400, 280],
    [300, 420],
    [270, 250],
    [330, 110],
    [370, -60],
  ],
  V.deep,
  V.mid,
);
two(
  [
    [300, 420],
    [330, 520],
    [180, 600],
    [70, 690],
    [0, 720],
    [0, 520],
    [130, 470],
    [270, 250],
  ],
  V.deep,
  V.lo,
);
two(
  [
    [330, 110],
    [270, 250],
    [130, 470],
    [0, 520],
    [0, 480],
    [110, 430],
    [236, 230],
  ],
  V.lo,
  V.hi,
);
for (const s of [1, -1]) {
  L.save();
  L.scale(s, 1);
  L.fillStyle = INK;
  for (const q of [
    [
      [250, -380],
      [330, -230],
      [370, -60],
      [330, 110],
      [316, 108],
      [352, -60],
      [316, -222],
      [238, -366],
    ],
    [
      [452, -330],
      [340, -336],
      [250, -386],
      [340, -318],
      [452, -316],
    ],
  ])
    L.fill(path(P(q)));
  L.restore();
}
// inside
const open = [
  [0, -310],
  [120, -300],
  [250, -366],
  [330, -222],
  [352, -60],
  [318, 110],
  [250, 250],
  [120, 420],
  [0, 470],
];
L.fillStyle = INK;
L.fill(path(both(open)));
// visor and jaw
two(
  [
    [0, 96],
    [70, 90],
    [262, 20],
    [296, 66],
    [244, 214],
    [112, 376],
    [0, 424],
  ],
  "#2a2166",
  "#3a2f8a",
);
two(
  [
    [262, 20],
    [296, 66],
    [244, 214],
    [112, 376],
    [0, 424],
    [0, 380],
    [96, 330],
    [212, 190],
  ],
  "#17123c",
  "#2a2166",
);
L.fillStyle = "#19e6ff";
L.fill(path("M-104 196 C-50 246 70 262 142 178 L158 150 L190 160 L168 196 C90 306 -60 296 -122 212 Z"));
L.fillStyle = "#e6fdff";
L.fill(path("M-78 222 C-20 258 80 254 144 190 L150 194 C84 276 -20 276 -78 222 Z"));
const vis = [
  [0, -96],
  [80, -130],
  [300, -190],
  [330, -60],
  [286, 20],
  [90, 60],
  [0, 60],
];
L.fillStyle = "#17123c";
L.fill(path(both(vis)));
L.strokeStyle = INK;
L.lineWidth = 14;
L.stroke(path(both(vis)));
two(
  [
    [80, -130],
    [300, -190],
    [312, -140],
    [90, -80],
    [0, -50],
    [0, -96],
  ],
  "#2c2468",
  "#3b318c",
);
// eyes of light, one a little narrower: a smirk in the look
L.fillStyle = "#19e6ff";
L.fill(path("M-58 26 L-78 -34 L-262 -70 L-262 -20 L-200 18 Z"));
L.fill(path("M58 26 L78 -22 L262 -52 L262 -14 L200 20 Z"));
L.fillStyle = "#e6fdff";
L.fill(path("M-80 12 L-92 -18 L-240 -48 L-240 -26 L-190 2 Z"));
L.fill(path("M80 14 L92 -8 L240 -34 L240 -22 L190 6 Z"));
// hair falling out of the hood
const lock = (q, a, b) => {
  L.fillStyle = INK;
  L.strokeStyle = INK;
  L.lineWidth = 16;
  L.stroke(path(P(q)));
  L.fillStyle = a;
  L.fill(path(P(q)));
  L.fillStyle = b;
  L.fill(path(P([q[0], q[1], q[2]])));
};
lock(
  [
    [-250, -362],
    [-290, -200],
    [-262, -60],
    [-206, -190],
    [-170, -322],
  ],
  "#ffd21f",
  "#ff9a1f",
);
lock(
  [
    [-190, -330],
    [-196, -190],
    [-150, -40],
    [-104, -180],
    [-70, -310],
  ],
  "#ffd21f",
  "#ff9a1f",
);
lock(
  [
    [-90, -312],
    [-76, -190],
    [10, -20],
    [36, -180],
    [30, -310],
  ],
  "#ffd21f",
  "#ff9a1f",
);
lock(
  [
    [20, -312],
    [60, -200],
    [160, -92],
    [150, -210],
    [130, -306],
  ],
  "#ffd21f",
  "#ff9a1f",
);
lock(
  [
    [120, -304],
    [190, -230],
    [288, -170],
    [262, -280],
    [236, -356],
  ],
  "#ffd21f",
  "#ff9a1f",
);
// the bolt: a small sign on the forehead of the hood
L.fillStyle = INK;
L.strokeStyle = INK;
L.lineWidth = 16;
const b = "M-34 -452 L30 -452 L8 -404 L44 -404 L-26 -316 L-8 -376 L-42 -376 Z";
L.stroke(path(b));
L.fillStyle = "#19e6ff";
L.fill(path(b));
const sh = layer(g);
sh.setTransform(1, 0, 0, 1, 18 * Kk, 26 * Kk);
sh.drawImage(L.canvas, 0, 0);
sh.setTransform(1, 0, 0, 1, 0, 0);
sh.globalCompositeOperation = "source-in";
sh.fillStyle = "rgba(60,0,40,.55)";
sh.fillRect(0, 0, W * Kk, H * Kk);
stamp(g, sh);
stamp(g, L);
save(g, "emblem.png");
