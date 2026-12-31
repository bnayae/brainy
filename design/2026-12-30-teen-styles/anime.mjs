import {
  band,
  glow,
  hair,
  layer,
  lin,
  line,
  lock,
  path,
  rad,
  rim,
  save,
  shape,
  sheet,
  stamp,
  taper,
  through,
} from "./pen.mjs";

const K = +(process.argv[2] ?? 1),
  W = 1200,
  H = 1500,
  g = sheet(W, H, K),
  INK = "#1a1030";
// ---------- behind: a hot evening sky with one hard shape of light
g.fillStyle = lin(g, 0, 0, 0, H, [0, "#1b1147"], [0.45, "#5a1f9c"], [0.75, "#ff3f86"], [1, "#ffb14a"]);
g.fillRect(0, 0, W, H);
g.save();
g.translate(610, 560);
g.rotate(-0.12);
g.fillStyle = "#ff5a5f";
g.beginPath();
g.arc(0, 0, 440, 0, 7);
g.fill();
g.globalCompositeOperation = "destination-over";
g.restore();
g.fillStyle = lin(g, 0, 130, 0, 1000, [0, "#ffd24a"], [1, "#ff4a76"]);
g.beginPath();
g.arc(620, 560, 440, 0, 7);
g.fill();
for (let i = 0; i < 6; i++) {
  g.fillStyle = ["#ff3f86", "#e83593", "#c62d9c", "#a326a0", "#7c209f", "#5a1f9c"][i];
  g.fillRect(150, 700 + i * 55, 950, 8 + i * 6);
}
for (const [x, w, h, c] of [
  [-20, 170, 560, "#4a1c86"],
  [170, 90, 800, "#4a1c86"],
  [940, 100, 860, "#4a1c86"],
  [1060, 160, 600, "#4a1c86"],
  [60, 130, 690, "#2a1260"],
  [250, 120, 470, "#2a1260"],
  [860, 110, 520, "#2a1260"],
  [1010, 120, 720, "#2a1260"],
]) {
  g.fillStyle = c;
  g.fill(
    path(`M${x} ${H} L${x} ${H - h + 40} L${x + w * 0.4} ${H - h} L${x + w} ${H - h + 26} L${x + w} ${H} Z`),
  );
  g.fillStyle = "#ff7aa8";
  g.fillRect(x + w - 5, H - h + 30, 4, h);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? "#ffc46a" : "#4df0ff";
    g.globalAlpha = 0.75;
    g.fillRect(x + 18 + ((i * 37) % (w - 50)), H - h + 80 + i * 74, 30, 7);
    g.globalAlpha = 1;
  }
}
const L = layer(g);
// ---------- hair: cool white with blue shadows, one streak of colour
const HC = { base: "#eef2ff", dark: "#8f97dc", lite: "#ffffff", line: INK },
  HB = { base: "#7d84cf", dark: "#4b4c9e", line: INK },
  ST = { base: "#19d9ff", dark: "#1486d8", lite: "#b8fbff", line: INK };
const tilt = (fn) => {
  L.save();
  L.translate(600, 800);
  L.rotate(-0.07);
  L.translate(-600, -800);
  fn();
  L.restore();
};
const HK = { base: "#241c68", dark: "#150f42", line: "#0f0924" };
tilt(() =>
  hair(
    L,
    [
      [
        [
          [660, 330],
          [850, 350],
          [985, 480],
          [1058, 668],
        ],
        74,
      ],
      [
        [
          [660, 400],
          [860, 480],
          [950, 640],
          [1010, 822],
        ],
        80,
      ],
      [
        [
          [650, 460],
          [800, 620],
          [850, 760],
          [872, 930],
        ],
        78,
      ],
      [
        [
          [640, 520],
          [740, 660],
          [770, 780],
          [752, 900],
        ],
        60,
      ],
      [
        [
          [560, 330],
          [400, 360],
          [290, 480],
          [214, 640],
        ],
        70,
        { flip: 1 },
      ],
      [
        [
          [560, 420],
          [390, 520],
          [330, 680],
          [290, 826],
        ],
        70,
        { flip: 1 },
      ],
      [
        [
          [560, 480],
          [430, 600],
          [392, 720],
          [400, 868],
        ],
        60,
        { flip: 1 },
      ],
    ],
    HK,
    { lw: 7 },
  ),
);
// ---------- neck and jacket
shape(L, "M520 760 C525 860 505 930 470 985 L600 1130 L800 985 C760 930 745 850 742 720 Z", "#f3b99c", {
  ink: INK,
  fn: (c) => {
    c.fillStyle = "#c9708a";
    c.fill(path("M500 740 L560 850 C620 900 700 850 750 740 L770 1000 C700 960 640 950 560 985 Z"));
  },
});
const jacket =
  "M60 1520 C70 1300 120 1170 260 1110 L455 1030 C520 1120 640 1170 770 1030 L960 1100 C1110 1170 1150 1320 1165 1520 Z";
shape(L, jacket, "#262147", {
  ink: INK,
  lw: 8,
  fn: (c) => {
    c.fillStyle = "#17132f";
    c.fill(path("M455 1030 C560 1200 660 1190 770 1030 L830 1520 L420 1520 Z"));
    c.fill(path("M800 1060 C900 1200 960 1350 930 1520 L1200 1520 L1200 1100 Z"));
    c.fillStyle = "#3a3373";
    c.fill(path("M130 1230 C180 1160 260 1130 330 1105 C260 1180 210 1290 200 1420 L170 1520 L60 1520 Z"));
  },
});
// the raised collar, open on one side
shape(
  L,
  "M452 1040 C420 960 412 900 430 850 C470 930 540 1010 620 1060 C600 1110 575 1150 560 1190 C510 1150 470 1100 452 1040 Z",
  "#322b62",
  {
    ink: INK,
    lw: 7,
    fn: (c) => {
      c.fillStyle = "#4a4190";
      c.fill(path("M452 1040 C420 960 412 900 430 850 L462 905 C452 950 470 1010 520 1090 L560 1190 Z"));
    },
  },
);
shape(
  L,
  "M620 1060 C720 1010 790 920 812 820 C850 900 850 980 800 1070 C745 1130 660 1180 590 1200 C590 1150 600 1100 620 1060 Z",
  "#322b62",
  {
    ink: INK,
    lw: 7,
    fn: (c) => {
      c.fillStyle = "#1b1638";
      c.fill(
        path(
          "M812 820 C850 900 850 980 800 1070 C745 1130 660 1180 590 1200 L600 1150 C700 1110 780 1010 800 900 Z",
        ),
      );
    },
  },
);
for (const [P, c, w] of [
  [
    [
      [440, 868],
      [480, 940],
      [550, 1015],
      [618, 1066],
    ],
    "#19d9ff",
    11,
  ],
  [
    [
      [806, 842],
      [785, 930],
      [720, 1010],
      [624, 1066],
    ],
    "#19d9ff",
    11,
  ],
  [
    [
      [596, 1200],
      [600, 1320],
      [598, 1510],
    ],
    "#19d9ff",
    9,
  ],
  [
    [
      [262, 1112],
      [250, 1240],
      [262, 1380],
      [250, 1510],
    ],
    "#ff3f86",
    12,
  ],
  [
    [
      [962, 1104],
      [985, 1240],
      [975, 1380],
      [992, 1510],
    ],
    "#ff3f86",
    12,
  ],
])
  glow(L, (q) => line(q, P, w, c, 0.02, 0.98), 9, 0.7);
for (const P of [
  [
    [300, 1130],
    [350, 1230],
    [340, 1330],
  ],
  [
    [380, 1090],
    [450, 1190],
    [470, 1300],
  ],
  [
    [860, 1090],
    [820, 1190],
    [830, 1290],
  ],
  [
    [1060, 1240],
    [1010, 1330],
    [1020, 1430],
  ],
])
  line(L, P, 6, "#120e27");
shape(L, "M150 1180 C200 1130 270 1104 340 1080 L372 1170 C300 1196 230 1236 176 1300 Z", "#ff3f86", {
  ink: INK,
  lw: 6,
  fn: (c) => {
    c.fillStyle = "#b51f74";
    c.fill(path("M160 1250 L372 1140 L372 1190 L170 1320 Z"));
  },
});
shape(L, "M742 1138 L786 1114 L985 1520 L920 1520 Z", "#4b429a", {
  ink: INK,
  lw: 6,
  fn: (c) => {
    c.fillStyle = "#2f2870";
    c.fill(path("M775 1110 L800 1110 L1000 1520 L962 1520 Z"));
  },
});
shape(L, "M792 1268 L868 1230 L896 1286 L820 1324 Z", "#d7dcf5", {
  ink: INK,
  lw: 6,
  fn: (c) => {
    c.fillStyle = "#8a8fc4";
    c.fill(path("M800 1300 L900 1250 L900 1330 L800 1330 Z"));
  },
});
L.save();
L.translate(420, 1360);
L.rotate(-0.05);
L.fillStyle = "#ffd24a";
L.fill(path("M-62 -46 L62 -46 L74 0 L62 46 L-62 46 L-74 0 Z"));
L.strokeStyle = INK;
L.lineWidth = 6;
L.stroke(path("M-62 -46 L62 -46 L74 0 L62 46 L-62 46 L-74 0 Z"));
L.fillStyle = INK;
L.fill(
  path(
    "M-24 -34 L-6 -34 L-6 -8 C20 -16 34 0 32 12 C30 30 4 36 -24 28 Z M-6 8 L-6 16 C6 18 14 14 13 9 C12 4 2 4 -6 8 Z",
  ),
  "evenodd",
);
L.restore();
// ---------- head
tilt(() => {
  const SK = "#ffd2b4",
    SH = "#ee8f92";
  // the ear is a small machine
  shape(
    L,
    "M738 560 C760 530 800 535 806 580 C810 630 790 690 752 700 C735 690 728 610 738 560 Z",
    "#d7dcf5",
    {
      ink: INK,
      lw: 6,
      fn: (c) => {
        c.fillStyle = "#8a8fc4";
        c.fill(path("M775 530 L815 530 L815 710 L748 705 C785 680 790 610 775 530 Z"));
      },
    },
  );
  glow(
    L,
    (q) => {
      q.fillStyle = "#19d9ff";
      q.beginPath();
      q.ellipse(768, 612, 13, 30, 0.12, 0, 7);
      q.fill();
    },
    10,
    0.9,
  );
  const face =
    "M404 420 C398 480 402 525 408 560 C400 590 402 622 410 650 C424 706 460 766 502 806 C520 822 548 824 570 814 C630 790 700 742 730 690 C746 640 752 560 748 420 Z";
  shape(L, face, SK, {
    ink: INK,
    lw: 7,
    fn: (c) => {
      c.fillStyle = SH;
      c.fill(
        path(
          "M404 400 L760 400 L760 700 C745 735 690 775 640 800 C690 740 716 690 712 640 C706 600 716 560 700 520 C660 560 640 500 600 530 C570 500 540 545 505 515 C470 545 440 510 404 540 Z",
        ),
      ); // hair casts it
      c.fillStyle = "#fff0e0";
      c.fill(path("M486 640 L498 676 L484 690 Z"));
    },
  });
  // seams: this kid is partly built
  L.strokeStyle = "#c4677c";
  L.lineWidth = 4;
  L.stroke(path("M722 628 L684 660 L684 722 L640 772"));
  L.stroke(path("M684 690 L712 700"));
  glow(
    L,
    (q) => {
      q.fillStyle = "#19d9ff";
      q.fill(path("M640 690 L668 664 L668 690 Z"));
    },
    7,
    0.9,
  );
  // eyes
  const eye = (cx, cy, w, h, iris, dark, tech) => {
    const s = w / 130,
      X = (x) => cx + x * s,
      Y = (y) => cy + (y * h) / 84;
    const white = path(
      `M${X(-66)} ${Y(-2)} C${X(-40)} ${Y(-44)} ${X(30)} ${Y(-50)} ${X(62)} ${Y(-20)} C${X(60)} ${Y(10)} ${X(44)} ${Y(38)} ${X(8)} ${Y(42)} C${X(-28)} ${Y(42)} ${X(-52)} ${Y(26)} ${X(-66)} ${Y(-2)} Z`,
    );
    L.save();
    L.fillStyle = "#fffafc";
    L.fill(white);
    L.clip(white);
    const ix = X(-6),
      iy = Y(-4),
      rx = 36 * s,
      ry = (44 * h) / 84;
    L.fillStyle = dark;
    L.beginPath();
    L.ellipse(ix, iy, rx + 4, ry + 4, 0, 0, 7);
    L.fill();
    L.fillStyle = lin(L, 0, iy - ry, 0, iy + ry, [0, dark], [0.45, iris], [1, "#eaffff"]);
    L.beginPath();
    L.ellipse(ix, iy, rx, ry, 0, 0, 7);
    L.fill();
    if (tech) {
      L.strokeStyle = "#eaffff";
      L.lineWidth = 3.5;
      for (const k of [0.78, 0.5]) {
        L.setLineDash([12, 7]);
        L.beginPath();
        L.ellipse(ix, iy, rx * k, ry * k, 0, 0, 7);
        L.stroke();
      }
      L.setLineDash([]);
      L.fillStyle = "#06263f";
      L.beginPath();
      L.ellipse(ix, iy, rx * 0.26, ry * 0.26, 0, 0, 7);
      L.fill();
    } else {
      L.fillStyle = "#160a2c";
      L.beginPath();
      L.ellipse(ix, iy - 2, rx * 0.42, ry * 0.5, 0, 0, 7);
      L.fill();
    }
    L.fillStyle = "rgba(40,20,90,.38)";
    L.fillRect(X(-80), Y(-60), 170 * s, (34 * h) / 84);
    L.fillStyle = "#fff";
    L.beginPath();
    L.ellipse(ix - rx * 0.36, iy - ry * 0.42, rx * 0.26, ry * 0.2, -0.3, 0, 7);
    L.fill();
    L.beginPath();
    L.ellipse(ix + rx * 0.4, iy + ry * 0.42, rx * 0.12, ry * 0.1, 0, 0, 7);
    L.fill();
    L.restore();
    line(
      L,
      [
        [X(-74), Y(6)],
        [X(-56), Y(-20)],
        [X(-10), Y(-45)],
        [X(40), Y(-40)],
        [X(78), Y(-14)],
      ],
      17 * s ** 0.6,
      INK,
      0.35,
      0.8,
    );
    line(
      L,
      [
        [X(58), Y(-26)],
        [X(74), Y(-14)],
        [X(92), Y(-22)],
      ],
      9,
      INK,
      0.1,
      0.4,
    );
    line(
      L,
      [
        [X(46), Y(30)],
        [X(14), Y(44)],
        [X(-22), Y(40)],
      ],
      5,
      "#7a3450",
    );
    line(
      L,
      [
        [X(-40), Y(-58)],
        [X(6), Y(-68)],
        [X(52), Y(-56)],
      ],
      4.5,
      "#b34b6c",
    );
  };
  L.save();
  L.translate(462, 0);
  L.scale(-1, 1);
  L.translate(-462, 0);
  eye(458, 594, 100, 80, "#ff9a2e", "#7a1f3a");
  L.restore();
  eye(622, 592, 134, 86, "#25e2ff", "#0b4a9e", true);
  glow(
    L,
    (q) => {
      q.strokeStyle = "rgba(37,226,255,.55)";
      q.lineWidth = 3;
      q.beginPath();
      q.ellipse(616, 588, 33, 42, 0, 0, 7);
      q.stroke();
    },
    12,
    0.8,
  );
  line(
    L,
    [
      [548, 506],
      [610, 492],
      [690, 520],
      [706, 534],
    ],
    19,
    "#231c66",
    0.25,
    0.45,
  );
  line(
    L,
    [
      [500, 510],
      [462, 500],
      [420, 524],
    ],
    17,
    "#231c66",
    0.25,
    0.45,
  );
  line(
    L,
    [
      [498, 640],
      [482, 684],
      [500, 694],
    ],
    6,
    "#a8405f",
    0.6,
    0.7,
  ); // nose
  line(
    L,
    [
      [474, 744],
      [520, 752],
      [566, 744],
      [592, 722],
    ],
    8,
    INK,
    0.3,
    0.75,
  );
  line(
    L,
    [
      [506, 772],
      [532, 776],
      [552, 771],
    ],
    5,
    "#b34b6c",
  );
  line(
    L,
    [
      [588, 712],
      [598, 722],
      [596, 734],
    ],
    5,
    "#b34b6c",
  );
  // ---------- the front hair
  const top = [],
    bot = [];
  for (let i = 0; i <= 22; i++) {
    const a = Math.PI * (1.04 - (i / 22) * 1.08),
      x = 625 + Math.cos(a) * 330,
      y = 455 - Math.sin(a) * 190;
    top.push([x, y - (i % 2 ? 16 : 0)]);
    bot.push([x, y + (i % 2 ? 26 : 8)]);
  }
  const HALO = "M" + [...top, ...bot.reverse()].map((p) => p.map(Math.round).join(" ")).join(" L") + " Z";
  const flip = 1,
    blue = { base: "#19d9ff", dark: "#1787e0" };
  hair(
    L,
    [
      [
        [
          [610, 300],
          [500, 200],
          [400, 150],
          [262, 168],
        ],
        74,
        { flip },
      ],
      [
        [
          [620, 300],
          [590, 190],
          [600, 110],
          [560, 30],
        ],
        66,
        { flip },
      ],
      [
        [
          [640, 300],
          [690, 180],
          [780, 110],
          [884, 78],
        ],
        74,
      ],
      [
        [
          [660, 310],
          [800, 230],
          [900, 220],
          [1030, 280],
        ],
        74,
      ],
      [
        [
          [670, 330],
          [840, 330],
          [950, 410],
          [1040, 520],
        ],
        66,
      ],
      [
        [
          [580, 300],
          [440, 290],
          [340, 350],
          [232, 470],
        ],
        70,
        { flip },
      ],
      [
        [
          [570, 320],
          [430, 380],
          [366, 500],
          [316, 668],
        ],
        62,
        { flip },
      ],
      [
        [
          [680, 340],
          [830, 420],
          [890, 560],
          [916, 744],
        ],
        66,
      ],
      [
        [
          [690, 380],
          [790, 480],
          [812, 620],
          [800, 800],
        ],
        52,
      ],
      [
        [
          [580, 340],
          [450, 420],
          [404, 540],
          [388, 716],
        ],
        46,
        { flip },
      ],
      [
        [
          [640, 290],
          [740, 400],
          [770, 520],
          [738, 664],
        ],
        56,
      ],
      [
        [
          [620, 290],
          [690, 400],
          [706, 510],
          [660, 622],
        ],
        52,
        { ...blue },
      ],
      [
        [
          [600, 290],
          [630, 400],
          [628, 490],
          [574, 586],
        ],
        52,
      ],
      [
        [
          [585, 290],
          [560, 400],
          [540, 480],
          [476, 566],
        ],
        50,
        { flip },
      ],
      [
        [
          [575, 300],
          [490, 400],
          [462, 470],
          [424, 560],
        ],
        40,
        { flip },
      ],
    ],
    { base: "#3b34a0", dark: "#231c66", lite: "#6f68ea", line: "#0f0924", halo: path(HALO) },
    { lw: 7 },
  );
  for (const P of [
    [
      [610, 270],
      [590, 220],
      [540, 190],
    ],
    [
      [650, 270],
      [690, 230],
      [740, 200],
    ],
    [
      [700, 330],
      [770, 350],
      [830, 400],
    ],
    [
      [560, 330],
      [500, 350],
      [450, 400],
    ],
    [
      [650, 330],
      [690, 390],
      [706, 440],
    ],
  ])
    line(L, P, 5, "#6a63d8", 0.5, 0.6);
});
rim(L, -9, 5, "#ff4f96", 0.95);
rim(L, 7, 6, "#ffc46a", 0.9);
stamp(g, L);
save(g, "anime.png");
