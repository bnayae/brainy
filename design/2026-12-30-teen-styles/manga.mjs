import { band, hair, layer, lin, line, path, save, shape, sheet, stamp, taper, through } from "./pen.mjs";

const K = +(process.argv[2] ?? 1),
  W = 1200,
  H = 1500,
  g = sheet(W, H, K),
  INK = "#0b0b10",
  PAPER = "#f6f4ee",
  ACID = "#c6ff1a";
/** Screentone: dots whose size follows a slope. */
const tone = (c, p, x0, y0, x1, y1, a, b, step = 13, col = INK) => {
  c.save();
  if (p) c.clip(p);
  c.fillStyle = col;
  const dx = x1 - x0,
    dy = y1 - y0,
    l2 = dx * dx + dy * dy;
  for (let i = -20; i < (W * 1.5) / step; i++)
    for (let j = -80; j < (H * 2.4) / step; j++) {
      const x = (i + (j & 1) / 2) * step,
        y = j * step * 0.5,
        t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)),
        r = step * (a + (b - a) * t);
      if (r > 0.4 && y > -20 && y < H + 20) {
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
    }
  c.restore();
};
g.fillStyle = PAPER;
g.fillRect(0, 0, W, H);
g.fillStyle = ACID;
g.fill(path("M150 210 L1010 90 L1080 860 L880 1190 L230 1230 L90 760 Z"));
tone(g, path("M150 210 L1010 90 L1080 860 L880 1190 L230 1230 L90 760 Z"), 300, 1200, 700, 500, 0.36, 0, 22);
// lines of speed that aim at her
let seed = 7;
const R = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < 150; i++) {
  const a = R() * 6.28,
    r0 = 560 + R() * 260,
    w = 3 + R() * 15;
  g.fillStyle = INK;
  g.fill(
    band(
      [
        [560 + Math.cos(a) * r0, 600 + Math.sin(a) * r0],
        [560 + Math.cos(a) * 1500, 600 + Math.sin(a) * 1500],
      ],
      (t) => w * t,
      -1,
      1,
      2,
    ),
  );
}
const L = layer(g);
L.save();
L.translate(W, 0);
L.scale(-1, 1);
const tilt = (fn) => {
  L.save();
  L.translate(600, 800);
  L.rotate(0.1);
  L.translate(-600, -800);
  fn();
  L.restore();
};
// a long tail of hair in the wind
tilt(() =>
  hair(
    L,
    [
      [
        [
          [700, 300],
          [880, 210],
          [1060, 260],
          [1230, 180],
        ],
        60,
      ],
      [
        [
          [700, 320],
          [900, 290],
          [1080, 400],
          [1260, 420],
        ],
        70,
      ],
      [
        [
          [700, 340],
          [880, 380],
          [1020, 540],
          [1190, 640],
        ],
        72,
      ],
      [
        [
          [700, 350],
          [850, 440],
          [940, 640],
          [1080, 830],
        ],
        66,
      ],
      [
        [
          [700, 360],
          [820, 500],
          [870, 680],
          [930, 900],
        ],
        48,
      ],
    ],
    { base: "#17171f", dark: "#000", line: INK },
    { lw: 6 },
  ),
);
shape(L, "M330 1090 C340 960 400 880 520 868 L760 868 C900 880 960 960 980 1110 Z", "#fff", {
  ink: INK,
  lw: 9,
  fn: (c, p) => {
    tone(c, p, 650, 860, 650, 1100, 0.44, 0.44, 12);
  },
});
shape(L, "M530 760 C530 860 510 930 470 1000 L610 1140 L800 990 C765 930 745 850 742 720 Z", PAPER, {
  ink: INK,
  lw: 6,
  fn: (c) => {
    c.fillStyle = INK;
    c.fill(path("M500 750 L560 850 C630 900 700 830 760 730 L770 960 C700 930 640 930 570 1000 Z"));
  },
});
// hoodie
const hood =
  "M40 1520 C60 1310 130 1180 280 1120 C360 1080 430 1060 470 990 C540 1110 700 1120 812 960 C860 1050 930 1090 1000 1130 C1120 1200 1160 1330 1180 1520 Z";
shape(L, hood, PAPER, {
  ink: INK,
  lw: 9,
  fn: (c, p) => {
    tone(c, p, 200, 1100, 1100, 1500, 0.1, 0.46);
    c.fillStyle = INK;
    c.fill(path("M812 960 C900 1100 940 1300 900 1520 L1200 1520 L1200 1100 Z"));
    c.fill(path("M470 990 C560 1160 720 1150 812 960 L840 1040 C760 1220 540 1230 440 1050 Z"));
  },
});
shape(
  L,
  "M320 1100 C390 1060 450 1010 470 930 C520 1080 730 1100 806 920 C840 1010 900 1070 985 1120 C900 1190 780 1230 660 1230 C520 1230 400 1170 320 1100 Z",
  "#fff",
  {
    ink: INK,
    lw: 9,
    fn: (c, p) => {
      tone(c, p, 320, 1100, 700, 1150, 0.05, 0.5);
      c.fillStyle = INK;
      c.fill(path("M806 920 C840 1010 900 1070 985 1120 L760 1240 C850 1150 850 1030 800 960 Z"));
    },
  },
);
L.save();
L.translate(585, 1395);
L.scale(-3.6, 3.6);
L.rotate(0.06);
L.lineWidth = 3.4;
const B = path(
  "M-30 -38 L-10 -42 L-8 -12 C18 -22 38 -4 35 14 C32 34 4 42 -26 34 Z M-7 6 L-6 17 C6 19 14 14 13 8 C12 2 2 1 -7 6 Z",
);
L.strokeStyle = INK;
L.stroke(B);
L.fillStyle = ACID;
L.fill(B, "evenodd");
L.restore();
L.save();
L.clip(path(hood));
for (const [x, y] of [
  [215, 1235],
  [232, 1300],
  [240, 1365],
]) {
  L.fillStyle = INK;
  L.fill(path(`M${x - 130} ${y + 40} L${x + 10} ${y - 14} L${x + 18} ${y + 14} L${x - 130} ${y + 74} Z`));
}
L.restore();
for (const [P, w] of [
  [
    [
      [330, 1140],
      [380, 1260],
      [360, 1400],
    ],
    9,
  ],
  [
    [
      [250, 1180],
      [250, 1300],
      [220, 1420],
    ],
    8,
  ],
  [
    [
      [420, 1230],
      [440, 1300],
      [430, 1380],
    ],
    7,
  ],
  [
    [
      [770, 1250],
      [790, 1320],
      [770, 1450],
    ],
    7,
  ],
])
  line(L, P, w, INK);
for (const x of []) {
  L.fillStyle = ACID;
  L.fill(
    band(
      [
        [x, 1150],
        [x + 8, 1260],
        [x - 4, 1350],
      ],
      () => 9,
    ),
  );
  L.strokeStyle = INK;
  L.lineWidth = 5;
  L.stroke(
    band(
      [
        [x, 1150],
        [x + 8, 1260],
        [x - 4, 1350],
      ],
      () => 9,
    ),
  );
  shape(L, `M${x - 16} 1350 h26 v44 h-26 Z`, "#fff", { ink: INK, lw: 4 });
}
tilt(() => {
  shape(L, "M738 560 C764 530 806 540 806 590 C806 640 786 690 752 700 C735 690 728 610 738 560 Z", PAPER, {
    ink: INK,
    lw: 6,
  });
  line(
    L,
    [
      [784, 566],
      [768, 600],
      [774, 650],
    ],
    6,
    INK,
  );
  for (const [y, r] of [
    [700, 17],
    [748, 11],
  ]) {
    L.fillStyle = ACID;
    L.strokeStyle = INK;
    L.lineWidth = 5;
    const p = path(`M${770 - r} ${y} L${770 + r} ${y} L770 ${y + r * 1.8} Z`);
    L.fill(p);
    L.stroke(p);
  }
  const face =
    "M404 420 C398 480 402 525 408 560 C400 590 402 622 412 650 C428 706 466 766 508 804 C524 818 546 820 568 810 C630 786 700 742 730 690 C746 640 752 560 748 420 Z";
  shape(L, face, "#fffdf8", {
    ink: INK,
    lw: 7,
    fn: (c, p) => {
      c.save();
      c.clip(
        path(
          "M404 400 L760 400 L760 700 L716 700 C716 620 716 560 700 520 C660 560 640 500 600 530 C570 500 540 545 505 515 C470 545 440 510 404 540 Z",
        ),
      );
      tone(c, null, 400, 400, 760, 700, 0.3, 0.3, 11);
      c.restore();
    },
  });
  const eye = (cx, cy, w, h) => {
    const s = w / 130,
      X = (x) => cx + x * s,
      Y = (y) => cy + (y * h) / 84,
      white = path(
        `M${X(-66)} ${Y(4)} C${X(-40)} ${Y(-26)} ${X(30)} ${Y(-40)} ${X(66)} ${Y(-22)} C${X(60)} ${Y(8)} ${X(44)} ${Y(32)} ${X(8)} ${Y(36)} C${X(-28)} ${Y(36)} ${X(-52)} ${Y(24)} ${X(-66)} ${Y(4)} Z`,
      );
    L.save();
    L.fillStyle = "#fff";
    L.fill(white);
    L.clip(white);
    const ix = X(-8),
      iy = Y(-4),
      rx = 33 * s,
      ry = (42 * h) / 84;
    L.fillStyle = INK;
    L.beginPath();
    L.ellipse(ix, iy, rx + 4, ry + 4, 0, 0, 7);
    L.fill();
    L.fillStyle = ACID;
    L.beginPath();
    L.ellipse(ix, iy + ry * 0.2, rx * 0.86, ry * 0.7, 0, 0, 7);
    L.fill();
    L.fillStyle = INK;
    L.beginPath();
    L.ellipse(ix, iy, rx * 0.4, ry * 0.46, 0, 0, 7);
    L.fill();
    L.fillStyle = "#fff";
    L.beginPath();
    L.ellipse(ix - rx * 0.4, iy - ry * 0.3, rx * 0.28, ry * 0.2, -0.3, 0, 7);
    L.fill();
    L.restore();
    line(
      L,
      [
        [X(-76), Y(12)],
        [X(-56), Y(-8)],
        [X(-10), Y(-34)],
        [X(40), Y(-38)],
        [X(96), Y(-34)],
      ],
      21 * s ** 0.6,
      INK,
      0.35,
      0.8,
    );
    line(
      L,
      [
        [X(60), Y(-34)],
        [X(84), Y(-22)],
        [X(104), Y(-24)],
      ],
      10,
      INK,
      0.1,
      0.4,
    );
    line(
      L,
      [
        [X(46), Y(26)],
        [X(14), Y(38)],
        [X(-22), Y(34)],
      ],
      5,
      INK,
    );
    line(
      L,
      [
        [X(-36), Y(-50)],
        [X(10), Y(-60)],
        [X(60), Y(-56)],
      ],
      4,
      INK,
    );
  };
  L.save();
  L.translate(462, 0);
  L.scale(-1, 1);
  L.translate(-462, 0);
  eye(458, 594, 100, 76);
  L.restore();
  eye(622, 592, 134, 82);
  line(
    L,
    [
      [546, 520],
      [610, 496],
      [690, 500],
      [712, 510],
    ],
    15,
    INK,
    0.25,
    0.45,
  );
  line(
    L,
    [
      [500, 522],
      [462, 504],
      [418, 512],
    ],
    13,
    INK,
    0.25,
    0.45,
  );
  // a mask over nose and mouth, with a small machine in it
  shape(
    L,
    "M411 652 C440 640 470 646 494 636 C520 640 640 650 734 640 C734 690 712 716 690 736 C640 780 600 800 568 814 C546 822 524 820 506 804 C464 764 430 706 411 652 Z",
    "#16161d",
    {
      ink: INK,
      lw: 7,
      fn: (c, p) => {
        c.fillStyle = "#fff";
        c.fill(path("M494 636 L560 640 L540 700 L500 690 Z"));
        tone(c, p, 720, 640, 520, 780, 0.34, 0.02, 11, "#8b8b96");
        c.fillStyle = ACID;
        c.fill(path("M411 652 C520 690 640 690 734 640 L734 660 C640 710 520 712 418 676 Z"));
      },
    },
  );
  shape(L, "M624 706 m-34 0 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0", "#fff", { ink: INK, lw: 5 });
  L.fillStyle = INK;
  for (let i = 0; i < 6; i++) {
    L.save();
    L.translate(624, 706);
    L.rotate((i * Math.PI) / 3);
    L.fillRect(-3, -26, 6, 16);
    L.restore();
  }
  L.beginPath();
  L.arc(624, 706, 7, 0, 7);
  L.fill();
  L.strokeStyle = INK;
  L.lineWidth = 11;
  L.stroke(path("M730 650 L770 610"));
  // hair, tied back, with long pieces beside the face
  const flip = 1,
    c = { base: "#1b1b24", dark: "#050507", lite: "#fff", line: INK };
  const top = [],
    bot = [];
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * (0.96 - (i / 26) * 0.86),
      x = 600 + Math.cos(a) * 270,
      y = 440 - Math.sin(a) * 170;
    top.push([x, y - (i % 2 ? 22 : 0)]);
    bot.push([x, y + (i % 2 ? 30 : 6)]);
  }
  c.halo = path("M" + [...top, ...bot.reverse()].map((p) => p.map(Math.round).join(" ")).join(" L") + " Z");
  hair(
    L,
    [
      [
        [
          [560, 250],
          [640, 240],
          [730, 290],
          [780, 380],
        ],
        90,
        { root: 1 },
      ],
      [
        [
          [520, 300],
          [600, 220],
          [700, 240],
          [790, 330],
        ],
        80,
        { root: 1 },
      ],
      [
        [
          [700, 300],
          [770, 340],
          [800, 430],
          [790, 560],
        ],
        60,
      ],
      [
        [
          [580, 290],
          [430, 320],
          [366, 440],
          [372, 620],
        ],
        62,
        { flip },
      ],
      [
        [
          [570, 300],
          [410, 380],
          [350, 560],
          [380, 800],
        ],
        40,
        { flip },
      ],
      [
        [
          [690, 330],
          [770, 460],
          [790, 640],
          [748, 860],
        ],
        40,
      ],
      [
        [
          [620, 270],
          [716, 370],
          [752, 480],
          [742, 590],
        ],
        48,
      ],
      [
        [
          [610, 270],
          [650, 370],
          [660, 470],
          [622, 566],
        ],
        48,
      ],
      [
        [
          [600, 270],
          [590, 380],
          [560, 470],
          [500, 548],
        ],
        46,
        { flip },
      ],
      [
        [
          [590, 275],
          [520, 360],
          [470, 440],
          [424, 530],
        ],
        44,
        { flip },
      ],
      [
        [
          [600, 250],
          [540, 190],
          [450, 180],
          [370, 230],
        ],
        36,
        { flip },
      ],
      [
        [
          [640, 240],
          [700, 180],
          [780, 180],
          [840, 220],
        ],
        40,
      ],
    ],
    c,
    { lw: 6 },
  );
  // goggles on the head
  L.save();
  L.translate(590, 330);
  L.rotate(-0.08);
  shape(L, "M-240 10 C-150 -40 150 -50 236 -10 L236 30 C150 -6 -150 4 -236 54 Z", ACID, { ink: INK, lw: 6 });
  for (const x of [-96, 70]) {
    shape(
      L,
      `M${x - 84} -30 L${x + 60} -52 L${x + 86} 10 L${x + 50} 58 L${x - 62} 66 L${x - 94} 20 Z`,
      "#fff",
      { ink: INK, lw: 8 },
    );
    shape(L, `M${x - 62} -14 L${x + 48} -30 L${x + 64} 10 L${x + 38} 40 L${x - 50} 46 L${x - 72} 18 Z`, INK, {
      ink: INK,
      lw: 2,
      fn: (q) => {
        q.fillStyle = "#fff";
        q.fill(path(`M${x - 40} -40 L${x - 6} -40 L${x - 44} 60 L${x - 78} 60 Z`));
        q.fill(path(`M${x + 14} -40 L${x + 24} -40 L${x - 14} 60 L${x - 24} 60 Z`));
      },
    });
  }
  L.restore();
});
L.restore();
// white line of paper around her, as if cut out
const o = layer(g);
for (let i = 0; i < 24; i++) {
  o.save();
  o.setTransform(1, 0, 0, 1, Math.cos(i * 0.2618) * 13 * K, Math.sin(i * 0.2618) * 13 * K);
  o.drawImage(L.canvas, 0, 0);
  o.restore();
}
o.save();
o.globalCompositeOperation = "source-in";
o.fillStyle = PAPER;
o.fillRect(0, 0, W, H);
o.restore();
stamp(g, o);
stamp(g, L);
save(g, "manga.png");
