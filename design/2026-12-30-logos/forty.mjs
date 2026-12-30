// Twenty more, numbers 21 to 40, on the directions the owner liked: stone, maze, division, growing, wink.   node forty.mjs
import { And, ASC, D, disc, G, line, O, P, rect, T, U, WB, WID, WN, WY, X } from "./mark.mjs";
import { cut, draw, INK, move, spin, spiral, word } from "./twenty.mjs";
export const set = (letters, gaps, tail) => {
  let x = 0;
  const out = [];
  let room;
  letters.forEach(([parts, w], i) => {
    out.push(...move(parts, x));
    if (i === letters.length - 1 && tail !== undefined) room = x + tail;
    x += w + (gaps[i] ?? 0);
  });
  return { parts: out, room };
};
export const poly = (...p) => P(`M${p.map((q) => q.join(" ")).join(" L")} Z`);
export const gem = (x, y, r) => poly([x, y - r], [x + r, y], [x, y + r], [x - r, y]);
const base = rect(-400, -900, 5000, 900 + X),
  inStone = rect(-400, ASC, 5000, X - ASC);

// 21, 38: small letters cut with straight strokes only
export const S = {
  bOut: poly([0, ASC], [100, ASC], [100, -10], [470, 245], [100, 500], [0, 500]),
  bIn: poly([100, 106], [301, 245], [100, 384]),
  aOut: poly([470, 0], [470, 500], [370, 500], [0, 245], [356, 0]),
  aIn: poly([370, 106], [169, 245], [370, 384]),
  r: poly([0, 0], [100, 0], [100, 34], [150, 0], [319, 0], [100, 151], [100, 500], [0, 500]),
  n: poly(
    [0, 500],
    [0, 146],
    [215, -6],
    [430, 146],
    [430, 500],
    [330, 500],
    [330, 192],
    [215, 111],
    [100, 192],
    [100, 500],
  ),
  y: U(
    poly(
      [0, 0],
      [100, 0],
      [100, 308],
      [215, 389],
      [330, 308],
      [330, 0],
      [430, 0],
      [430, 354],
      [215, 506],
      [0, 354],
    ),
    poly([330, 0], [430, 0], [430, 590], [177, 764], [8, 764], [330, 542]),
  ),
};
export const stoneWord = (b, dot = [gem(50, -146, 86)], a = [[D(S.aOut, S.aIn)]]) =>
  set(
    [
      [b, 470],
      [[[S.r]], 319],
      [a, 470],
      [[[rect(0, 0, 100, 500)], dot], 100],
      [[[S.n]], 430],
      [[[S.y]], 430],
    ],
    [24, -22, 86, 86, 80],
    8,
  );

// 22: the chisel opens where it stops, so every end is wider than the middle
const chisB = D(
  P(`M0 ${ASC} H128 Q250 -176 400 -62 Q288 8 214 96 Q330 178 440 300 Q280 392 128 500 H0 Q36 134 0 ${ASC} Z`),
  P("M106 -118 Q190 -92 268 -52 Q182 -4 104 58 Q108 -30 106 -118 Z"),
  P("M104 146 Q206 206 300 288 Q200 338 106 402 Q110 272 104 146 Z"),
);
const chisR = D(
  P(
    `M0 ${ASC} H128 Q250 -176 400 -62 Q288 8 216 104 Q300 330 440 500 H288 Q180 340 104 176 Q104 340 128 500 H0 Q36 134 0 ${ASC} Z`,
  ),
  P("M106 -118 Q190 -92 268 -52 Q182 -4 104 58 Q108 -30 106 -118 Z"),
);
const chisA = D(
  P(
    `M196 ${ASC} H328 Q400 150 524 500 H392 Q360 410 340 322 Q262 334 176 368 Q154 434 132 500 H0 Q124 150 196 ${ASC} Z`,
  ),
  P("M262 -44 Q290 110 318 232 Q256 242 204 262 Q240 110 262 -44 Z"),
);
const chisN = P(
  `M0 ${ASC} H140 Q234 60 366 250 Q372 10 352 ${ASC} H480 Q444 134 480 500 H352 Q250 210 114 4 Q104 260 128 500 H0 Q36 134 0 ${ASC} Z`,
);
const chisY = P(
  `M0 ${ASC} H140 Q180 -60 252 62 Q322 -60 364 ${ASC} H504 Q414 40 308 196 Q300 350 316 500 H188 Q204 350 196 196 Q90 40 0 ${ASC} Z`,
);
const chisI = P(`M0 ${ASC} H128 Q92 134 128 500 H0 Q36 134 0 ${ASC} Z`);
const chis = { B: chisB, R: chisR, A: chisA, I: chisI, N: chisN, Y: chisY };

// 23: every letter in a block of its own
const block = (w, j) => {
  const [a, b, c, d] = j;
  return line(
    `M${-70 + a} ${ASC - 66 + b} L${w + 70 + c} ${ASC - 66 + d} L${w + 70 - a} ${X + 66 - b} L${-70 - c} ${X + 66 + a} Z`,
    34,
  );
};
const fillBlock = (w, j) => {
  const [a, b, c, d] = j;
  return U(
    block(w, j),
    poly(
      [-70 + a, ASC - 66 + b],
      [w + 70 + c, ASC - 66 + d],
      [w + 70 - a, X + 66 - b],
      [-70 - c, X + 66 + a],
    ),
  );
};
const caps = { B: 392, R: 392, A: 500, I: 84, N: 414, Y: 480 },
  shift = { A: 30, Y: 16 };
const jit = [
  [8, 26, -6, -14],
  [-6, -10, 6, 20],
  [8, 24, -4, -6],
  [-6, 4, 6, 24],
  [6, -14, -6, 14],
  [0, 20, 6, -14],
];
const tablets = [..."BRAINY"].map((l, i) => [
  [[D(fillBlock(caps[l], jit[i]), T(cut(l), shift[l] ?? 0))]],
  caps[l],
]);

// 24: a whole stone, and only slits of light
export const M = {
  B: D(
    poly([0, ASC], [250, ASC], [436, -84], [330, 118], [470, 312], [262, 500], [0, 500]),
    poly([128, -120], [270, -72], [128, -8]),
    poly([128, 232], [300, 300], [128, 380]),
  ),
  R: D(
    poly(
      [0, ASC],
      [262, ASC],
      [440, -60],
      [312, 150],
      [470, 500],
      [282, 500],
      [168, 262],
      [168, 500],
      [0, 500],
    ),
    poly([140, -116], [276, -52], [140, 18]),
  ),
  A: D(
    poly([170, ASC], [350, ASC], [520, 500], [336, 500], [300, 372], [220, 372], [184, 500], [0, 500]),
    poly([260, 6], [300, 226], [220, 226]),
  ),
  I: rect(0, ASC, 164, 732),
  N: poly(
    [0, ASC],
    [176, ASC],
    [322, 150],
    [322, ASC],
    [480, ASC],
    [480, 500],
    [304, 500],
    [158, 118],
    [158, 500],
    [0, 500],
  ),
  Y: poly(
    [0, ASC],
    [186, ASC],
    [260, 10],
    [334, ASC],
    [520, ASC],
    [342, 236],
    [342, 500],
    [178, 500],
    [178, 236],
  ),
};

// 25, 26: a maze of straight walls
export const wall = (d, w) => line(d, w, false);
const triPath = "V446 L560 232 L166 20 V304 L372 214 L262 156",
  triBox = 590;
const triMaze = T(And(wall(`M31 -420 ${triPath}`, 58), rect(-60, -330, 800, 830)), 0, 0),
  triMazeA = spin(And(wall(`M31 -20 ${triPath}`, 58), rect(-60, -200, 800, 700)), triBox);
const sq = (top) => wall(`M32 ${top} V468 H488 V32 H150 V350 H370 V150 H268 V252`, 64);
// 27: the round maze, on both round letters, and its curl at the end of the y
const spiralA = spin(
  line(
    "M34 0 V250 A226 224 0 0 0 486 250 A170 224 0 0 0 146 250 A113 116 0 0 0 372 250 A56 76 0 0 0 260 250",
    68,
  ),
  520,
);
// 28: a path runs inside every letter
const Q = 152,
  lane = (d) => line(d, 24),
  ch = Q * 0.92,
  mid = (W, m) => [W / 2 - Q / 2, m];
const [rx] = mid(WB),
  ry = 258 - ch / 2,
  cy = 250;
const laneB = lane(`M${Q / 2} ${ASC - 60} V250 A${rx} ${ry} 0 1 0 ${WB / 2 - 20} ${cy - ry + 1}`),
  _laneRing = lane(`M${Q / 2} -400 V250`);
// 29: rings with gates, and a ball that is almost there
export const ringOf = (r, w) => D(disc(260, 250, r + w / 2), disc(260, 250, r - w / 2));
export const gate = (r, a, w) => T(rect(0, -w / 2, r, w), 260, 250, 1, a);
export const rings = (stemTop) =>
  U(
    D(ringOf(232, 52), gate(400, -52, 78)),
    D(ringOf(132, 48), gate(200, 128, 78)),
    rect(2, stemTop, 52, X - 250 - stemTop + 0),
  );
// 30, 40: a stroke that grows along its way
export function swell(segs, w0, w1, ease = 1) {
  const pts = [];
  for (const s of segs)
    if (s[0] === "L") {
      const [, x1, y1, x2, y2] = s;
      for (let i = 0; i <= 60; i++) pts.push([x1 + ((x2 - x1) * i) / 60, y1 + ((y2 - y1) * i) / 60]);
    } else {
      const [, cx, cy2, a, b, t0, t1] = s;
      for (let i = 0; i <= 160; i++) {
        const t = ((t0 + ((t1 - t0) * i) / 160) * Math.PI) / 180;
        pts.push([cx + a * Math.cos(t), cy2 + b * Math.sin(t)]);
      }
    }
  const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.01);
  let len = 0;
  const at = p.map((q, i) => (len += i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0));
  const l = [],
    r = [];
  p.forEach((q, i) => {
    const a = p[Math.max(0, i - 1)],
      b = p[Math.min(p.length - 1, i + 1)],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      w = (w0 + (w1 - w0) * (at[i] / len) ** ease) / 2,
      nx = (-(b[1] - a[1]) / L) * w,
      ny = ((b[0] - a[0]) / L) * w;
    l.push([q[0] + nx, q[1] + ny]);
    r.push([q[0] - nx, q[1] - ny]);
  });
  return U(
    poly(...l, ...r.reverse()),
    disc(p[0][0], p[0][1], w0 / 2),
    disc(p.at(-1)[0], p.at(-1)[1], w1 / 2),
  );
}
const curl = (top, w0, w1) =>
  swell(
    [
      ["A", 316, 250, 56, 76, 180, 360],
      ["A", 259, 250, 113, 116, 0, 180],
      ["A", 316, 250, 170, 224, 180, 360],
      ["A", 260, 250, 226, 218, 0, 180],
      ["L", 34, 250, 34, top],
    ],
    w0,
    w1,
  );
const growB = swell(
  [
    ["L", 40, ASC + 12, 40, 250],
    ["A", 256, 250, 216, 196, 180, -78],
  ],
  24,
  150,
  1.25,
);

// division
const slant = (y, w = 84, a = -14) => T(rect(-140, -w / 2, 280, w), 0, y, 1, a);
const stoneDiv = [
  [slant(134), "acc"],
  [gem(-14, -56, 74), "acc"],
  [gem(14, 324, 74), "acc"],
];
const dee = (x, y, w, h) =>
  P(`M${x} ${y} H${x + w - h / 2} A${h / 2} ${h / 2} 0 0 1 ${x + w - h / 2} ${y + h} H${x} Z`);
const divB = [
  [rect(0, ASC, 118, 732)],
  [dee(150, ASC, 262, 274), "acc"],
  [rect(118, 74, 332, 62)],
  [dee(150, 168, 300, 332), "acc"],
];
// the letter is the stone, and the sign is cut out of it
export const stoneB = [
  [
    D(
      poly([0, ASC], [150, ASC], [470, -66], [330, 104], [500, 306], [150, 500], [0, 500]),
      gem(212, -70, 66),
      T(rect(-140, -26, 700, 52), 250, 116, 1, -14),
      gem(228, 316, 78),
    ),
  ],
];
const slice = (parts, y = 262, h = 34, dx = 46) =>
  parts
    .flatMap(([p, c]) => [
      [And(p, rect(-300, -900, 6000, 900 + y - h / 2)), c],
      [T(And(p, rect(-300, y + h / 2, 6000, 2000)), dx), c],
    ])
    .filter(([p]) => {
      const b = p.computeTightBounds();
      return b[2] > b[0];
    });
const iDiv = [[rect(0, 0, 118, 300)], [disc(59, -118, 78), "acc"], [disc(59, 422, 78), "acc"]];
// winks: the letter does it, never a face
const slitB = D(G.bSolid(), line("M136 232 C186 318 336 318 384 232", 46));
const lidDot = D(disc(59, -132, 104), line("M-70 -128 C-4 -186 122 -186 188 -128", 28));
const closing = (w) => D(G.bSolid(w), And(G.hole(w), P("M-40 226 Q260 336 560 226 V640 H-40 Z")));
const shutB = D(S.bOut, poly([146, 222], [362, 222], [328, 268], [146, 268]));
// growing
const heavy = [34, 56, 80, 104, 128, 152];
const grownCaps = () => {
  const [b, r, a, i, n, y] = heavy;
  const tri = (w, yTop, yMid, yBot, W) => {
    const m = (yMid - yTop) / W,
      t = w * Math.hypot(1, m);
    const m2 = (yBot - yMid) / W,
      t2 = w * Math.hypot(1, m2),
      xi = W - (t + t2) / (m + m2);
    return [
      poly([0, yTop], [w * 1.15, yTop + m * w * 0.02], [W, yMid], [w * 1.15, yBot], [0, yBot]),
      poly([w, yTop + m * w + t], [xi, yTop + m * xi + t], [w, yBot - m2 * w - t2]),
    ];
  };
  const bowl = (w, y0, ym, y1, W) => {
    const [o, h] = tri(w, y0, ym, y1, W);
    return D(o, h);
  };
  const B1 = And(
      U(rect(0, ASC, b, 732), bowl(b, ASC - 6, -60, 122, 350), bowl(b, 92, 300, 506, 384)),
      inStone,
    ),
    R1 = And(
      U(rect(0, ASC, r, 732), bowl(r, ASC - 8, -48, 146, 372), wall("M96 40 L372 640", r)),
      rect(0, ASC, 460, 732),
    );
  const A1 = And(
      U(wall("M-32 700 L236 -420 L504 700", a), wall("M-6 330 L478 212", a)),
      rect(-40, ASC, 600, 732),
    ),
    N1 = And(
      U(
        rect(0, ASC, n, 732),
        rect(330, ASC, n, 732),
        poly([0, ASC], [n * 1.08, ASC], [330 + n, 500], [330 - n * 0.08, 500]),
      ),
      inStone,
    ),
    Y1 = poly(
      [0, ASC],
      [y * 1.12, ASC],
      [268, 8],
      [536 - y * 1.12, ASC],
      [536, ASC],
      [268 + y / 2, 232],
      [268 + y / 2, 500],
      [268 - y / 2, 500],
      [268 - y / 2, 232],
    );
  return set(
    [
      [[[B1]], 380],
      [[[R1]], 372],
      [[[A1]], 480],
      [[[rect(0, ASC, i, 732)]], i],
      [[[N1]], 330 + n],
      [[[Y1]], 536],
    ],
    [48, 14, 92, 72, 26],
  );
};
const grownB = () => {
  return U(
    rect(0, ASC, 40, 732),
    D(poly([0, ASC], [48, ASC], [330, -70], [0, 92]), poly([40, ASC + 78], [208, -70], [40, 14])),
    D(poly([0, 40], [452, 270], [48, 500], [0, 500]), poly([40, 196], [186, 270], [40, 344])),
  );
};
const g6 = [30, 58, 88, 118, 144, 168];

export const MORE = {
  chip: {
    t: "אבן באותיות קטנות",
    g: "אבן",
    bg: "#c2512b",
    on: "#fff1d8",
    make: () => stoneWord([[D(S.bOut, S.bIn)]]),
    icon: () => [[D(S.bOut, S.bIn)]],
  },
  chisel: {
    t: "מכת אזמל",
    g: "אבן",
    bg: "#2b2140",
    on: "#ffcf8f",
    make: () =>
      set(
        [..."BRAINY"].map((l) => [[[chis[l]]], { B: 440, R: 440, A: 524, I: 128, N: 480, Y: 504 }[l]]),
        [24, -12, 40, 48, 30],
      ),
    icon: () => [[chisB]],
  },
  tablets: {
    t: "שש אבנים",
    g: "אבן",
    bg: "#e9b872",
    on: INK,
    make: () => ({ ...set(tablets, [190, 190, 190, 190, 190]), under: X + 220 }),
    icon: () => tablets[0][0],
  },
  monolith: {
    t: "סלע",
    g: "אבן",
    bg: "#14102b",
    on: "#ffffff",
    make: () =>
      set(
        [..."BRAINY"].map((l) => [[[M[l]]], { B: 470, R: 470, A: 520, I: 164, N: 480, Y: 520 }[l]]),
        [26, 12, 36, 36, 26],
      ),
    icon: () => [[M.B]],
  },
  trimaze: {
    t: "מבוך באבן",
    g: "אבן ומבוך",
    bg: "#7a2e1d",
    on: "#ffe2b8",
    make: () =>
      set(
        [
          [[[triMaze]], triBox],
          [[[And(wall("M31 600 V-300 M10 118 L330 -38", 58), rect(0, -8, 330, 508))]], 270],
          [[[triMazeA]], triBox],
          [[[rect(0, 0, 58, 500)], [gem(29, -130, 64)]], 58],
          [[[And(wall("M31 600 V120 L210 32 L389 120 V600", 58), base)]], 420],
          [[[wall("M31 0 V380 L210 468 L389 380 V0 M389 340 V566 L120 698", 58)]], 420],
        ],
        [84, 14, 92, 88, 84],
        100,
      ),
    icon: () => [[triMaze]],
  },
  square: {
    t: "מבוך מרובע",
    g: "מבוך",
    bg: "#0f766e",
    make: () =>
      set(
        [
          [[[sq(ASC)]], 520],
          [[[wall("M32 500 V32 H262", 64)]], 262],
          [[[spin(sq(0), 520)]], 520],
          [[[rect(0, 0, 64, 500)], [rect(-6, -190, 76, 76)]], 64],
          [[[wall("M32 500 V32 H408 V500", 64)]], 440],
          [[[wall("M32 0 V468 H408 M408 0 V732 H120", 64)]], 440],
        ],
        [66, 44, 88, 88, 84],
        100,
      ),
    icon: () => [[sq(ASC)]],
  },
  twin: {
    t: "שני מבוכים",
    g: "מבוך",
    bg: "#0b6e69",
    make: () =>
      word(
        {
          b: { parts: [[spiral]] },
          a: { parts: [[spiralA]] },
          r: { parts: [[line("M34 466 V238 A212 212 0 0 1 246 26", 68)]], width: 280 },
          i: { parts: [[line("M34 34 V466", 68)], [disc(34, -150, 54)]], width: 68 },
          n: { parts: [[line("M34 466 V238 A205 212 0 0 1 444 238 V466", 68)]] },
          y: {
            parts: [
              [line("M34 34 V262 A205 212 0 0 0 444 262 M444 34 V524 A206 206 0 0 1 238 730 H130", 68)],
            ],
            width: 478,
          },
        },
        68,
      ),
    icon: () => [[spiral], [T(spiralA, 560, 0)]],
  },
  path: {
    t: "השביל",
    g: "מבוך",
    bg: "#4f35e0",
    make: () => {
      const n = lane(`M${Q / 2} 600 V252 A${WN / 2 - Q / 2} ${258 - ch / 2} 0 0 1 ${WN - Q / 2} 252 V600`);
      return word(
        {
          b: { parts: [[D(G.b(Q), laneB)]] },
          r: {
            parts: [
              [
                D(
                  G.r(Q),
                  lane(`M${Q / 2} 600 V250 A${250 - Q / 2} ${258 - ch / 2} 0 0 1 250 ${ch / 2 - O} H400`),
                ),
              ],
            ],
          },
          a: {
            parts: [
              [
                D(
                  G.a(Q),
                  spin(lane(`M${Q / 2} -60 V250 A${rx} ${ry} 0 1 0 ${WB / 2 - 20} ${cy - ry + 1}`), WB),
                ),
              ],
            ],
          },
          i: { parts: [[D(G.i(Q), lane(`M${Q / 2} -60 V600`))], [G.dot(Q)]], width: Q },
          n: { parts: [[D(G.n(Q), n)]] },
          y: {
            parts: [
              [
                D(
                  G.y(Q),
                  lane(
                    `M${Q / 2} -60 V250 A${WY / 2 - Q / 2} ${258 - ch / 2} 0 0 0 ${WY / 2 + 60} ${508 - ch / 2 - 10}`,
                  ),
                  lane(
                    `M${WY - Q / 2} -60 V528 A${WY / 2 - 82} ${236 - ch / 2} 0 0 1 ${WY / 2 + 6} ${764 - ch / 2} H-60`,
                  ),
                ),
              ],
            ],
          },
        },
        Q,
      );
    },
    icon: () => [[D(G.b(Q), laneB)]],
  },
  gates: {
    t: "כמעט במרכז",
    g: "מבוך",
    acc: "#ff5a1f",
    bg: "#14102b",
    hi: "#ff8a4a",
    make: () =>
      word(
        {
          b: { parts: [[rings(ASC)], [disc(260, 250, 52), "acc"]] },
          a: { parts: [[spin(rings(0), 520)], [disc(260, 250, 52)]] },
          i: { parts: [[rect(0, 0, 54, 500)], [disc(27, -140, 52)]], width: 54 },
        },
        54,
      ),
    icon: () => [[rings(ASC)], [disc(260, 250, 52), "acc"]],
  },
  unwind: {
    t: "יוצאים מהמבוך",
    g: "מבוך ומתחזק",
    bg: "#c81e6a",
    make: () =>
      word({
        b: { parts: [[curl(ASC + 50, 26, 104)]], width: 510 },
        r: {
          parts: [
            [
              swell(
                [
                  ["A", 250, 250, 204, 206, -90, -180],
                  ["L", 46, 250, 46, 448],
                ],
                40,
                104,
              ),
            ],
          ],
          width: 270,
          gap: 24,
        },
        a: { parts: [[spin(curl(52, 26, 104), 520)]] },
        i: { parts: [[swell([["L", 48, 30, 48, 448]], 60, 104)], [disc(48, -140, 60)]], width: 100 },
        n: {
          parts: [
            [
              swell(
                [
                  ["L", 34, 470, 34, 250],
                  ["A", 230, 250, 196, 210, 180, 360],
                  ["L", 426, 250, 426, 448],
                ],
                40,
                104,
              ),
            ],
          ],
        },
        y: {
          parts: [
            [
              swell(
                [
                  ["L", 34, 24, 34, 250],
                  ["A", 230, 250, 196, 204, 180, 0],
                ],
                40,
                90,
              ),
            ],
            [
              swell(
                [
                  ["A", 226, 520, 200, 200, 90, 0],
                  ["L", 426, 520, 426, 52],
                ],
                40,
                104,
              ),
            ],
            [line("M130 720 H226", 40)],
          ],
          width: 478,
        },
      }),
    icon: () => [[curl(ASC + 50, 34, 116)]],
  },
  stonediv: {
    t: "חילוק באבן",
    g: "אבן וחילוק",
    acc: "#d9481c",
    bg: "#d9481c",
    on: "#fff1d8",
    make: () =>
      set(
        [
          [[[cut("B")]], 392],
          [[[cut("R")]], 392],
          [[[T(cut("A"), 30)]], 500],
          [move(stoneDiv, 140), 280],
          [[[cut("N")]], 414],
          [[[T(cut("Y"), 16)]], 450],
        ],
        [58, 14, 74, 58, 26],
      ),
    icon: () => stoneB,
  },
  divb: {
    t: "סימן חילוק הוא האות",
    g: "חילוק",
    acc: "#6d35e8",
    bg: "#6d35e8",
    hi: "#d9c8ff",
    make: () => word({ b: { parts: divB, width: 450, gap: 60 } }),
    icon: () => divB,
  },
  idiv: {
    t: "חילוק עומד",
    g: "חילוק",
    acc: "#0a93b0",
    bg: "#0a7f9a",
    hi: "#c9f6ff",
    make: () => word({ a: { gap: 92 }, i: { parts: iDiv } }),
    icon: () => iDiv,
  },
  slice: {
    t: "מחולק לשניים",
    g: "חילוק",
    bg: "#ff5a1f",
    make: () => {
      const w = word();
      return { parts: slice(w.parts), room: w.room + 46 };
    },
    icon: () => slice([[G.b(128)]], 262, 40, 60),
  },
  slit: {
    t: "האות קורצת",
    g: "קריצה",
    bg: "#ff2e6c",
    make: () => word({ b: { parts: [[slitB]] } }),
    icon: () => [[slitB]],
  },
  lid: {
    t: "עפעף על הנקודה",
    g: "קריצה",
    acc: "#ff2e6c",
    bg: "#ffc531",
    on: INK,
    hi: "#e3104f",
    make: () => word({ a: { gap: 108 }, i: { parts: [[G.i()], [lidDot, "acc"]], gap: 104 } }),
    icon: () => [[G.b(126)], [T(lidDot, 214, -14, 1.14), "acc"]],
  },
  oneeye: {
    t: "חצי עצומה",
    g: "קריצה",
    bg: "#0c8f6b",
    make: () => word({ b: { parts: [[closing(118)]] } }),
    icon: () => [[closing(116)]],
  },
  stonewink: {
    t: "אבן קורצת",
    g: "אבן וקריצה",
    bg: "#8a3ffc",
    make: () => stoneWord([[shutB]]),
    icon: () => [[shutB]],
  },
  stonegrow: {
    t: "אבן מתחזקת",
    g: "אבן ומתחזק",
    bg: "#b3401f",
    on: "#ffe2b8",
    make: grownCaps,
    icon: () => [[grownB()]],
  },
  growline: {
    t: "מתחזק בקו אחד",
    g: "מתחזק",
    bg: "#1746d1",
    make: () => {
      let x = 0;
      const out = [];
      [..."brainy"].forEach((l, i) => {
        const w = g6[i];
        out.push([T(G[l](w), x)]);
        if (l === "i") out.push([T(G.dot(w), x)]);
        x += (l === "i" ? w : WID[l]) + (l === "y" ? 0 : { b: 44, r: 14, a: 90, i: 88, n: 84 }[l]);
      });
      return { parts: out, room: x - WY + 92 };
    },
    icon: () => [[growB]],
  },
};
if (process.argv[1].endsWith("forty.mjs"))
  draw(MORE, "fw", process.argv.slice(2).length ? process.argv.slice(2) : undefined);
