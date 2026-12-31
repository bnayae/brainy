// Twenty more, numbers 41 to 60: mazes first, then stone with division, growing, and a wink.   node sixty.mjs

import { gate, gem, M, poly, ringOf, S, set, stoneWord, swell, wall } from "./forty.mjs";
import { And, ASC, D, disc, G, line, rect, T, U, X } from "./mark.mjs";
import { cut, div, draw, glyph, INK, move, spin, spiral, word } from "./twenty.mjs";

const floor = rect(-400, -1200, 6000, 1200 + X),
  stoneBox = rect(-400, ASC, 6000, X - ASC);
// 41: one line holds the whole word. It is the stem of the b, runs under everything, and comes up as the y
const w41 = 72,
  curlB = "M36 250 A226 224 0 0 0 488 250 A170 224 0 0 0 148 250 A113 116 0 0 0 374 250 A56 76 0 0 0 262 250";
const under = (x, y = 900, r = 170) =>
  line(
    `M36 ${ASC + 36} V${y - r} A${r} ${r} 0 0 0 ${36 + r} ${y} H${x - r} A${r} ${r} 0 0 0 ${x} ${y - r} V36`,
    w41,
  );
const one = () => {
  const q = (d) => line(d, w41);
  const L = [
    [[[q(curlB)]], 524],
    [[[q("M36 464 V238 A206 202 0 0 1 242 36")]], 278],
    [[[spin(q(curlB.replace("M36 250", "M36 36 V250")), 524)]], 524],
    [[[q("M36 36 V464")], [disc(36, -140, 58)]], 72],
    [[[q("M36 464 V238 A200 202 0 0 1 436 238 V464")]], 472],
    [[[q("M36 36 V262 A200 202 0 0 0 436 262")]], 472],
  ];
  const m = set(L, [58, 34, 92, 92, 88]);
  let x = 0;
  for (const [i, l] of L.entries()) x += l[1] + ([58, 34, 92, 92, 88][i] ?? 0);
  return { parts: [...m.parts, [under(x - 36)]], heb: [330, 632, x - 660] };
};
// 42: folds of a brain
const bump = Array.from({ length: 9 }, (_, i) => {
  const a = (i * 40 - 90) * (Math.PI / 180);
  return disc(262 + Math.cos(a) * 172, 250 + Math.sin(a) * 172, 88);
});
const brain = D(
  U(rect(0, ASC, 118, 726), disc(262, 250, 190), ...bump),
  line("M268 -40 C236 60 300 120 262 200 C232 262 292 330 262 402", 32),
  line("M50 214 C110 196 156 226 154 276 C152 318 112 332 92 316", 30),
  line("M148 60 C176 96 178 128 158 152", 30),
  line("M476 196 C414 180 372 206 372 252 C372 296 414 312 434 296", 30),
  line("M376 58 C346 88 342 116 356 142", 30),
  line("M170 402 C186 382 194 366 190 348 M356 440 C340 420 330 400 336 376", 30),
);
// 43: a maze with one turn, heavy enough for the smallest icon
const sqH = (top) => wall(`M52 ${top} V448 H470 V52 H202 V298 H332`, 104);
// 44: the line goes in, turns in the middle, and comes out beside itself
const inout = (top) =>
  line(
    `M31 ${top} V225 A250 250 0 0 0 531 225 A150 190 0 0 0 231 225 A50 50 0 0 0 331 225 A50 78 0 0 1 431 225 A150 150 0 0 1 131 225 V${top}`,
    62,
    false,
  );
// 45: the way in is cut out of the letter itself
const way = (top) =>
  line(`M75 ${top} V250 A185 178 0 0 0 445 250 A123 162 0 0 0 199 250 A66 72 0 0 0 331 250`, 46);
// 46, 57: a wink is a line that points, and it is also the sign for "greater than"
const chev = (x, y, k, w) =>
  line(`M${x - 62 * k} ${y - 92 * k} L${x + 70 * k} ${y} L${x - 62 * k} ${y + 92 * k}`, w);
const winkMaze = U(D(ringOf(230, 60), gate(400, -48, 84)), rect(0, ASC, 60, 482), chev(262, 250, 0.86, 58));
// 47: the sign waits in the middle of the walls
const sqGate = (top) => wall(`M33 ${top} V467 H487 V33 H190`, 66);
// 48, 54: stone walls
const triH = (top) =>
  And(
    wall(`M46 ${top} V424 L610 226 L204 26 V262`, 92),
    rect(-90, top < -100 ? ASC : 0, 900, top < -100 ? 732 : 500),
  );
const thinN = U(
  rect(0, ASC, 60, 732),
  rect(354, ASC, 60, 732),
  poly([0, ASC], [64, ASC], [414, 500], [350, 500]),
);
const thin = (l, w = 60) =>
  And(
    U(...glyph[l].map((d) => wall(d.replaceAll("M42 ", `M${w / 2} `), w))),
    rect(l === "B" || l === "R" ? 0 : -80, ASC, l === "N" ? 402 : 800, 732),
  );
const twoB = And(
  U(
    wall("M30 900 V-900", 60),
    wall("M30 -210 L390 -44 L112 78 V-68 L232 -26", 56),
    wall("M30 478 L430 292 L112 142 V340 L262 288", 56),
  ),
  stoneBox,
);
// 49: straight walls that grow from the middle outwards
const grow4 = (pts, ws) =>
  U(
    ...ws.map((w, i) => {
      const [a, b] = [pts[i], pts[i + 1]],
        p = (ws[i - 1] ?? 0) / 2,
        n = (ws[i + 1] ?? 0) / 2,
        h = a[1] === b[1];
      const s = h ? Math.sign(b[0] - a[0]) : Math.sign(b[1] - a[1]);
      const A = (h ? a[0] : a[1]) - s * p,
        B = (h ? b[0] : b[1]) + s * n,
        lo = Math.min(A, B),
        L = Math.abs(B - A);
      return h ? rect(lo, a[1] - w / 2, L, w) : rect(a[0] - w / 2, lo, w, L);
    }),
  );
const sqGrow = (top) =>
  grow4(
    [
      [286, 262],
      [286, 170],
      [378, 170],
      [378, 338],
      [176, 338],
      [176, 45],
      [486, 45],
      [486, 449],
      [51, 449],
      [51, top],
    ],
    [24, 30, 38, 46, 56, 66, 78, 90, 102],
  );
// 50: a maze at the start of the word and a maze at its end
const tailCurl = "M444 34 V716 A196 192 0 0 1 52 716 A140 130 0 0 1 332 716 A84 86 0 0 1 164 716";
// 52, 53: the sign carved into the stone
const carved = D(S.bOut, gem(196, 148, 42), T(rect(-104, -22, 208, 44), 210, 246, 1, -14), gem(204, 344, 42));
const slabI = D(
  rect(0, ASC, 236, 732),
  gem(118, -72, 64),
  T(rect(-76, -27, 152, 54), 118, 134, 1, -14),
  gem(118, 340, 64),
);
const rockB = D(
  poly([0, ASC], [286, ASC], [452, -80], [366, 112], [490, 316], [300, 500], [0, 500]),
  gem(222, -72, 62),
  T(rect(-96, -26, 520, 52), 208, 124, 1, -14),
  gem(232, 328, 74),
);
// 55: every letter starts thin and ends strong, the way it is written
const g55 = {
  b: swell(
    [
      ["L", 40, ASC + 14, 40, 250],
      ["A", 256, 250, 216, 196, 180, -78],
    ],
    26,
    148,
    1.2,
  ),
  r: swell(
    [
      ["L", 34, 486, 34, 246],
      ["A", 236, 246, 202, 190, 180, 268],
    ],
    28,
    116,
    1.1,
  ),
  a: U(swell([["A", 258, 250, 214, 200, -28, -350]], 28, 112), swell([["L", 470, 52, 470, 442]], 100, 118)),
  i: swell([["L", 58, 26, 58, 440]], 36, 120),
  n: swell(
    [
      ["L", 34, 486, 34, 242],
      ["A", 238, 242, 204, 194, 180, 360],
      ["L", 442, 242, 442, 440],
    ],
    28,
    120,
  ),
  y: U(
    swell(
      [
        ["L", 34, 14, 34, 252],
        ["A", 238, 252, 204, 200, 180, 0],
      ],
      28,
      92,
    ),
    swell(
      [
        ["L", 442, 60, 442, 512],
        ["A", 250, 512, 192, 190, 0, 90],
        ["L", 250, 702, 136, 702],
      ],
      96,
      124,
    ),
  ),
};
// 56: the letters grow, and the icon holds the next one inside
const sizes = [0.6, 0.7, 0.8, 0.92, 1.06, 1.22];
const nest = [[G.b(88)], [T(G.b(150), 186, 178, 0.32)]];
// 58: the way is already found
const maze2 = (top) =>
  U(
    D(ringOf(230, 56), gate(400, -42, 92)),
    D(ringOf(122, 50), gate(200, 138, 88)),
    rect(2, top, 56, 250 - top),
  );
const solved = (() => {
  const R = 175,
    a = (d) => [262 + R * Math.cos((d * Math.PI) / 180), 250 + R * Math.sin((d * Math.PI) / 180)];
  const [x0, y0] = a(-42),
    [x1, y1] = a(138);
  const u = [Math.cos((-42 * Math.PI) / 180), Math.sin((-42 * Math.PI) / 180)];
  return U(
    line(`M${262 + u[0] * 330} ${250 + u[1] * 330} L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} L262 250`, 30),
    disc(262, 250, 44),
  );
})();
// 59: small stone letters, each heavier than the one before
const chipB = (w, flip) => {
  const s = 255 / (470 - w),
    th = w * 0.96 * Math.hypot(1, s),
    xi = w + (255 - th) / s,
    f = ([x, y]) => (flip ? [470 - x, 490 - y] : [x, y]);
  const o = flip
    ? [
        [0, -10],
        [w, -10],
        [470, 245],
        [w, 500],
        [0, 500],
      ]
    : [
        [0, ASC],
        [w, ASC],
        [w, -10],
        [470, 245],
        [w, 500],
        [0, 500],
      ];
  return And(
    D(
      poly(...o.map(f)),
      poly(
        ...[
          [w, -10 + th],
          [xi, 245],
          [w, 500 - th],
        ].map(f),
      ),
    ),
    rect(-10, ASC, 600, 732),
  );
};
const chipR = (w) => {
  const th = w * 1.166;
  return poly(
    [0, 0],
    [w, 0],
    [w, 34],
    [w + 49, 0],
    [w + (34 + th) / 0.689, 0],
    [w, 34 + th],
    [w, 500],
    [0, 500],
  );
};
const chipN = (w) => {
  const th = w * 1.176,
    yi = -6 + th + (215 - w) * Math.SQRT1_2;
  return poly(
    [0, 500],
    [0, 146],
    [215, -6],
    [430, 146],
    [430, 500],
    [430 - w, 500],
    [430 - w, yi],
    [215, -6 + th],
    [w, yi],
    [w, 500],
  );
};
const chipY = (w) => {
  const th = w * 1.176,
    yi = 506 - th - (215 - w) * Math.SQRT1_2,
    t2 = w * 1.166;
  return U(
    poly(
      [0, 0],
      [w, 0],
      [w, yi],
      [215, 506 - th],
      [430 - w, yi],
      [430 - w, 0],
      [430, 0],
      [430, 354],
      [215, 506],
      [0, 354],
    ),
    poly(
      [430 - w, 0],
      [430, 0],
      [430, 590],
      [177, 764],
      [430 - (174 + t2) / 0.689, 764],
      [430 - w, 590 - t2 + w * 0.689],
    ),
  );
};
const g59 = [30, 52, 76, 100, 122, 140];
// 60: the square maze with soft corners
const soft = (top) =>
  line(
    `M36 ${top} V374 A90 90 0 0 0 126 464 H394 A90 90 0 0 0 484 374 V126 A90 90 0 0 0 394 36 H240 A80 80 0 0 0 160 116 V288 A56 56 0 0 0 216 344 H300 A56 56 0 0 0 356 288 V196`,
    70,
  );
const plainSoft = (d) => line(d, 70),
  I6 = (w, sq) =>
    sq
      ? [[rect(0, 0, w, 500)], [rect(0, ASC + 8, w, w)]]
      : [[rect(0, 0, w, 500)], [disc(w / 2, -150, w * 0.8)]];

export const LAST = {
  oneline: {
    t: "קו אחד מחזיק הכול",
    g: "מבוך",
    bg: "#4a2fd8",
    make: one,
    icon: () => [
      [line(`M36 ${ASC + 36} V520 A130 130 0 0 0 166 650 H470 A130 130 0 0 0 600 520 V36`, w41)],
      [line(curlB, w41)],
    ],
  },
  brain: {
    t: "קפלים של מוח",
    g: "מבוך",
    bg: "#e0457b",
    make: () => word({ b: { parts: [[brain]], width: 524, gap: 50 } }),
    icon: () => [[brain]],
  },
  heavy: {
    t: "מבוך מרובע כבד",
    g: "מבוך",
    bg: "#0f766e",
    make: () =>
      set(
        [
          [[[sqH(ASC)]], 522],
          [[[wall("M52 500 V52 H300", 104)]], 300],
          [[[spin(sqH(0), 522)]], 522],
          [I6(104, true), 104],
          [[[wall("M52 500 V52 H400 V500", 104)]], 452],
          [[[wall("M52 0 V448 H400 M400 0 V712 H110", 104)]], 452],
        ],
        [56, 38, 72, 72, 68],
        110,
      ),
    icon: () => [[sqH(ASC)]],
  },
  inout: {
    t: "נכנסים ויוצאים",
    g: "מבוך",
    bg: "#14102b",
    on: "#8ff0dc",
    make: () =>
      word(
        {
          b: { parts: [[inout(ASC)]], width: 562 },
          a: { parts: [[spin(inout(0), 562)]], width: 562, gap: 86 },
        },
        62,
      ),
    icon: () => [[inout(ASC)]],
  },
  way: {
    t: "השביל חצוב באות",
    g: "מבוך",
    bg: "#ff5a1f",
    make: () =>
      word(
        {
          b: { parts: [[D(G.bSolid(150), way(ASC - 80))]] },
          a: { parts: [[D(G.aSolid(150), spin(way(-80), 520))]] },
        },
        150,
      ),
    icon: () => [[D(G.bSolid(150), way(ASC - 80))]],
  },
  winkmaze: {
    t: "קריצה במרכז",
    g: "מבוך וקריצה",
    bg: "#d61f69",
    make: () => word({ b: { parts: [[winkMaze]], width: 522 } }, 60),
    icon: () => [[winkMaze]],
  },
  divmaze: {
    t: "חילוק במרכז",
    g: "מבוך וחילוק",
    acc: "#e0561b",
    bg: "#1b2a6b",
    hi: "#ffc531",
    make: () =>
      set(
        [
          [[[sqGate(ASC)], ...div(262, 250, 0.74).map((p) => [p, "acc"])], 520],
          [[[wall("M33 500 V33 H262", 66)]], 262],
          [[[spin(sqGate(0), 520)]], 520],
          [I6(66, true), 66],
          [[[wall("M33 500 V33 H407 V500", 66)]], 440],
          [[[wall("M33 0 V467 H407 M407 0 V731 H120", 66)]], 440],
        ],
        [66, 44, 88, 88, 84],
        110,
      ),
    icon: () => [[sqGate(ASC)], ...div(262, 250, 0.8).map((p) => [p, "acc"])],
  },
  trih: {
    t: "מבוך אבן כבד",
    g: "אבן ומבוך",
    bg: "#a83a1c",
    on: "#ffe9c9",
    make: () =>
      set(
        [
          [[[triH(-500)]], 640],
          [[[And(wall("M46 700 V-300 M20 130 L400 -66", 92), rect(0, 0, 360, 500))]], 330],
          [[[spin(triH(-20), 640)]], 640],
          [[[rect(0, 0, 92, 500)], [gem(46, -146, 84)]], 92],
          [[[And(wall("M46 700 V150 L230 50 L414 150 V700", 92), floor)]], 460],
          [[[wall("M46 0 V350 L230 450 L414 350 V0 M414 330 V588 L120 734", 92)]], 460],
        ],
        [122, 4, 84, 76, 76],
        90,
      ),
    icon: () => [[triH(-500)]],
  },
  sqgrow: {
    t: "מבוך מרובע מתחזק",
    g: "מבוך ומתחזק",
    bg: "#6d28d9",
    make: () =>
      set(
        [
          [[[sqGrow(ASC)]], 525],
          [
            [
              [
                grow4(
                  [
                    [300, 34],
                    [51, 34],
                    [51, 500],
                  ],
                  [68, 102],
                ),
              ],
            ],
            300,
          ],
          [[[spin(sqGrow(0), 525)]], 525],
          [I6(102, true), 102],
          [
            [
              [
                grow4(
                  [
                    [24, 500],
                    [24, 36],
                    [430, 36],
                    [430, 500],
                  ],
                  [48, 72, 102],
                ),
              ],
            ],
            481,
          ],
          [
            [
              [
                grow4(
                  [
                    [24, 0],
                    [24, 462],
                    [430, 462],
                  ],
                  [48, 76],
                ),
              ],
              [
                grow4(
                  [
                    [430, 0],
                    [430, 724],
                    [120, 724],
                  ],
                  [102, 80],
                ),
              ],
            ],
            481,
          ],
        ],
        [52, 36, 72, 80, 76],
        120,
      ),
    icon: () => [[sqGrow(ASC)]],
  },
  bookends: {
    t: "מתחילים ונגמרים במבוך",
    g: "מבוך",
    bg: "#0369a1",
    make: () => ({
      ...word(
        {
          b: { parts: [[spiral]] },
          r: { parts: [[line("M34 466 V238 A212 212 0 0 1 246 26", 68)]], width: 280 },
          i: { parts: [[line("M34 34 V466", 68)], [disc(34, -150, 54)]], width: 68 },
          n: { parts: [[line("M34 466 V238 A205 212 0 0 1 444 238 V466", 68)]] },
          y: {
            parts: [[line(`M34 34 V262 A205 212 0 0 0 444 262 ${tailCurl}`, 68)]],
            width: 478,
            tail: 2030,
          },
        },
        68,
      ),
    }),
    icon: () => [[line(`M34 34 V262 A205 212 0 0 0 444 262 ${tailCurl}`, 74)]],
  },
  tallsign: {
    t: "החילוק הוא האות",
    g: "אבן וחילוק",
    bg: "#14102b",
    on: "#ffb27a",
    make: () =>
      set(
        [
          [[[cut("B")]], 392],
          [[[cut("R")]], 392],
          [[[T(cut("A"), 30)]], 500],
          [
            [[gem(60, -152, 80)], [poly([18, -34], [102, -56], [102, 302], [18, 324])], [gem(60, 420, 80)]],
            120,
          ],
          [[[cut("N")]], 414],
          [[[T(cut("Y"), 16)]], 450],
        ],
        [58, 14, 58, 74, 26],
      ),
    icon: () => [
      [gem(150, -170, 122)],
      [poly([72, 14], [228, -26], [228, 300], [72, 340])],
      [gem(150, 486, 122)],
    ],
  },
  carved: {
    t: "חצוב באבן קטנה",
    g: "אבן וחילוק",
    bg: "#0e7490",
    make: () => stoneWord([[carved]]),
    icon: () => [[carved]],
  },
  slab: {
    t: "לוח אבן",
    g: "אבן וחילוק",
    bg: "#d9481c",
    on: "#fff1d8",
    make: () =>
      set(
        [
          [[[M.B]], 470],
          [[[M.R]], 470],
          [[[M.A]], 520],
          [[[slabI]], 236],
          [[[M.N]], 480],
          [[[M.Y]], 520],
        ],
        [26, 12, 34, 36, 26],
      ),
    icon: () => [[rockB]],
  },
  twob: {
    t: "שני מבוכים באבן אחת",
    g: "אבן ומבוך",
    bg: "#7c2d12",
    on: "#ffe2b8",
    make: () =>
      set(
        [
          [[[twoB]], 470],
          [[[thin("R")]], 372],
          [[[T(thin("A"), 24)]], 480],
          [[[rect(0, ASC, 60, 732)]], 60],
          [[[thinN]], 414],
          [[[T(thin("Y"), 10)]], 470],
        ],
        [64, 20, 58, 72, 14],
      ),
    icon: () => [[twoB]],
  },
  written: {
    t: "כל אות מתחזקת",
    g: "מתחזק",
    bg: "#1746d1",
    make: () =>
      word({
        b: { parts: [[g55.b]], width: 540 },
        r: { parts: [[g55.r]], width: 292, gap: 26 },
        a: { parts: [[g55.a]], width: 529, gap: 84 },
        i: { parts: [[g55.i], [disc(58, -150, 74)]], width: 118 },
        n: { parts: [[g55.n]], width: 502 },
        y: { parts: [[g55.y]], width: 504, tail: 2200 },
      }),
    icon: () => [[g55.b]],
  },
  sizes: {
    t: "גדלים מאות לאות",
    g: "מתחזק",
    bg: "#ffc531",
    on: INK,
    make: () => {
      let x = 0;
      const out = [],
        A = { b: 520, r: 292, a: 520, i: 118, n: 478, y: 486 },
        Gp = { b: 56, r: 20, a: 98, i: 94, n: 88, y: 0 };
      [..."brainy"].forEach((l, i) => {
        const k = sizes[i],
          p = l === "i" ? [[G.i()], [G.dot()]] : [[G[l]()]];
        out.push(...move(p, x, X * (1 - k), k));
        x += A[l] * k + Gp[l] * (k + 0.1);
      });
      return { parts: out, room: x - 486 * 1.22 + 110 };
    },
    icon: () => nest,
  },
  greater: {
    t: "קורצת וגם גדולה",
    g: "קריצה",
    bg: "#ff2e6c",
    make: () =>
      word({
        b: { parts: [[D(G.bSolid(), chev(262, 250, 1, 62))]] },
        a: { parts: [[D(G.aSolid(), disc(258, 250, 78))]] },
      }),
    icon: () => [[D(G.bSolid(), chev(262, 250, 1, 62))]],
  },
  solved: {
    t: "מצאו את הדרך",
    g: "מבוך",
    acc: "#ff6a13",
    bg: "#14102b",
    hi: "#ff8a3c",
    make: () => word({ b: { parts: [[maze2(ASC)], [solved, "acc"]], width: 522 } }, 58),
    icon: () => [[maze2(ASC)], [solved, "acc"]],
  },
  chipgrow: {
    t: "אבן קטנה מתחזקת",
    g: "אבן ומתחזק",
    bg: "#14532d",
    on: "#e9ffd9",
    make: () => {
      const [b, r, a, i, n, y] = g59;
      return set(
        [
          [[[chipB(b)]], 470],
          [[[chipR(r)]], r + (34 + r * 1.166) / 0.689],
          [[[chipB(a, true)]], 470],
          [[[rect(0, 0, i, 500)], [gem(i / 2, -146, i * 0.86)]], i],
          [[[chipN(n)]], 430],
          [[[chipY(y)]], 430],
        ],
        [30, -14, 84, 82, 74],
        -40,
      );
    },
    icon: () => {
      const w = 120;
      return [[U(rect(0, ASC, 44, 732), chipB(w))]].map(([p]) => [D(p, rect(44, ASC, 200, 222 + 0))]);
    },
  },
  softmaze: {
    t: "מבוך רך",
    g: "מבוך",
    bg: "#0891b2",
    make: () =>
      set(
        [
          [[[soft(ASC + 36)]], 520],
          [[[plainSoft("M36 464 V126 A90 90 0 0 1 126 36 H258")]], 292],
          [[[spin(soft(36), 520)]], 520],
          [[[plainSoft("M36 36 V464")], [disc(36, -148, 56)]], 72],
          [[[plainSoft("M36 464 V126 A90 90 0 0 1 126 36 H330 A90 90 0 0 1 420 126 V464")]], 456],
          [
            [
              [
                plainSoft(
                  "M36 36 V374 A90 90 0 0 0 126 464 H330 A90 90 0 0 0 420 374 M420 36 V640 A90 90 0 0 1 330 730 H150",
                ),
              ],
            ],
            456,
          ],
        ],
        [62, 34, 88, 88, 84],
        110,
      ),
    icon: () => [[soft(ASC + 36)]],
  },
};
if (process.argv[1].endsWith("sixty.mjs"))
  draw(LAST, "sw", process.argv.slice(2).length ? process.argv.slice(2) : undefined);
