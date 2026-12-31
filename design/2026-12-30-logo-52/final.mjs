// The chosen mark, number 52: clean outlines, every file the app and the store need.   node final.mjs [gem FOLDER]
// "gem" draws the second version, with a small diamond at the end of the path inside the b.
import fs from "node:fs";
import { createRequire } from "node:module";
import { hebrew, P, T } from "../2026-12-30-logos/mark.mjs";

const { createCanvas } = createRequire(new URL("../2026-12-30-logos/mark.mjs", import.meta.url))(
  "@napi-rs/canvas",
);
const gem =
    process.argv[2] === "gem"
      ? [
          [322, 162],
          [372, 212],
          [322, 262],
          [272, 212],
        ]
      : null,
  DIR = process.argv[3] ?? ".";
const INK = "#14102b",
  CREAM = "#ffe9c9",
  RUST = "#a83a1c";
const r1 = (v) => +v.toFixed(1);
// One ribbon, 92 wide. The b is one line: down the stem, out to the point, back, and in. The a is the same line turned half a circle and cut on the baseline.
const S = 92,
  B = [
    [0, -232],
    [S, -232],
    [S, 370],
    [489, 226],
    [250, 100],
    [250, 266],
    [158, 266],
    [158, -52],
    [724, 241],
    [0, 503],
  ];
const at = (pts, x) => pts.map(([a, b]) => [a + x, b]);
const bowl = at(
  [
    [724, 500],
    [724 - S, 500],
    [724 - S, 130],
    [235, 274],
    [474, 400],
    [474, 234],
    [566, 234],
    [566, 500],
    [482, 500],
    [0, 259],
    [724, -3],
  ],
  0,
);
const n = [
  [0, 500],
  [0, 123],
  [230, -4],
  [460, 123],
  [460, 500],
  [368, 500],
  [368, 178],
  [230, 102],
  [S, 178],
  [S, 500],
];
const y = [
  [0, 0],
  [S, 0],
  [S, 322],
  [230, 398],
  [368, 322],
  [368, 0],
  [460, 0],
  [460, 616],
  [142, 774],
  [101, 692],
  [368, 559],
  [368, 427],
  [230, 504],
  [0, 377],
];
const r = [
  [0, 500],
  [0, 0],
  [S, 0],
  [S, 41],
  [172, 0],
  [342, 0],
  [342, 10],
  [S, 145],
  [S, 500],
];
const i = [
    [0, 0],
    [S, 0],
    [S, 500],
    [0, 500],
  ],
  dot = [
    [46, -232],
    [131, -147],
    [46, -62],
    [-39, -147],
  ];
const letters = [
  B,
  ...(gem ? [gem] : []),
  at(r, 764),
  at(bowl, 1012),
  at(i, 1822),
  at(dot, 1822),
  at(n, 1990),
  at(y, 2526),
];
const poly = (pts) => `M${pts.map((p) => p.map(r1).join(" ")).join("L")}Z`;
const W = 2526 + 460;
const word = letters.map(poly).join("");
const h = hebrew(W - 460 + 101 - 92),
  heb = h.paths
    .map((p) =>
      T(p, 0, 764 - h.h)
        .toSVGString()
        .replace(/\d+\.\d+/g, (v) => r1(+v)),
    )
    .join("");
const svg = (box, body, extra = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(r1).join(" ")}"${extra}><title>brainy</title>${body}</svg>\n`;
const path = (d, f) => `<path fill="${f}" d="${d}"/>`;
const out = (name, s) => {
  const f = `${DIR}/${name}`;
  fs.mkdirSync(f.replace(/[^/]*$/, "") || ".", { recursive: true });
  fs.writeFileSync(f, s);
};
const png = (f, w, hh, draw) => {
  const c = createCanvas(w, hh),
    g = c.getContext("2d");
  draw(g);
  out(f, c.toBuffer("image/png"));
};
const M = 92; // free space around the word: one ribbon
const full = [-M, -232 - M, W + 2 * M, 232 + 774 + 2 * M];
for (const [name, col, bg] of [
  ["on-light", INK],
  ["on-dark", CREAM],
  ["black", "#000000"],
  ["white", "#ffffff"],
]) {
  for (const [kind, d] of [
    ["word", word],
    ["word-hebrew", word + heb],
  ]) {
    out(`logo/${kind}-${name}.svg`, svg(full, path(d, col)));
    png(`logo/${kind}-${name}.png`, 2400, Math.round((2400 * full[3]) / full[2]), (g) => {
      const k = 2400 / full[2];
      g.scale(k, k);
      g.translate(-full[0], -full[1]);
      g.fillStyle = col;
      g.fill(P(d));
    });
  }
}
// The icon: the b, two thirds of what the phone shows. Its centre is set by eye, a little left of the middle of its box, because the point on the right is light.
const c = [335, 135.5];
const R = Math.max(...B.map(([x, z]) => Math.hypot(x - c[0], z - c[1]))),
  tall = 735;
const place = (size, high, pts) => {
  const k = high / tall;
  return pts.map(([a, b]) => [size / 2 + (a - c[0]) * k, size / 2 + (b - c[1]) * k]);
};
const shapes = gem ? [B, gem] : [B];
const icon = (size, high) => shapes.map((q) => poly(place(size, high, q))).join("");
const p2 = (size, high) =>
  shapes
    .map(
      (q) =>
        `M${place(size, high, q)
          .map((p) => p.map((v) => +v.toFixed(2)).join(","))
          .join("L")}Z`,
    )
    .join("");
const ST = 512 * (2 / 3);
out(
  "icon/icon.svg",
  svg([0, 0, 512, 512], `<rect width="512" height="512" fill="${RUST}"/>${path(icon(512, ST), CREAM)}`),
);
out(
  "icon/icon-rounded.svg",
  svg(
    [0, 0, 512, 512],
    `<rect width="512" height="512" rx="128" fill="${RUST}"/>${path(icon(512, ST), CREAM)}`,
  ),
);
out("icon/mark-one-colour.svg", svg([0, 0, 512, 512], path(icon(512, 440), "currentColor")));
for (const s of [512, 1024, 192, 180, 48, 32])
  png(`icon/icon-${s}.png`, s, s, (g) => {
    g.fillStyle = RUST;
    g.fillRect(0, 0, s, s);
    g.fillStyle = CREAM;
    g.fill(P(icon(s, (s * 2) / 3)));
  });
const vector = (body) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n    android:width="108dp"\n    android:height="108dp"\n    android:viewportWidth="108"\n    android:viewportHeight="108">\n${body}</vector>\n`;
const vp = (f, d) => `    <path\n        android:fillColor="${f}"\n        android:pathData="${d}" />\n`;
const d108 = p2(108, 48);
out("android/drawable/ic_brainy.xml", vector(vp(CREAM.toUpperCase(), d108)));
out("android/drawable/ic_wall.xml", vector(vp(RUST.toUpperCase(), "M0,0h108v108h-108z")));
out("android/drawable/ic_mono.xml", vector(vp("#FFFFFF", d108)));
const ad = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@drawable/ic_wall" />\n    <foreground android:drawable="@drawable/ic_brainy" />\n    <monochrome android:drawable="@drawable/ic_mono" />\n</adaptive-icon>\n`;
out("android/mipmap-anydpi-v26/ic_launcher.xml", ad);
out("android/mipmap-anydpi-v26/ic_launcher_round.xml", ad);
console.log("reach of the mark in dp", r1((R * 48) / tall), "of 33");
// shapes for the 3D sign, flattened
const flat = (d) => {
  const pts = [];
  let cur = [],
    x = 0,
    y0 = 0;
  for (const m of d.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const v = (m[2].match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (m[1] === "M") {
      cur = [v];
    } else if (m[1] === "L") cur.push(v);
    else if (m[1] === "Z") {
      pts.push(cur);
      cur = [];
      continue;
    } else {
      const q =
        m[1] === "Q"
          ? [
              [x, y0],
              [x + (2 / 3) * (v[0] - x), y0 + (2 / 3) * (v[1] - y0)],
              [v[2] + (2 / 3) * (v[0] - v[2]), v[3] + (2 / 3) * (v[1] - v[3])],
              [v[2], v[3]],
            ]
          : [
              [x, y0],
              [v[0], v[1]],
              [v[2], v[3]],
              [v[4], v[5]],
            ];
      for (let i2 = 1; i2 <= 10; i2++) {
        const t = i2 / 10,
          u = 1 - t;
        cur.push(
          [0, 1].map(
            (j) => u ** 3 * q[0][j] + 3 * u * u * t * q[1][j] + 3 * u * t * t * q[2][j] + t ** 3 * q[3][j],
          ),
        );
      }
    }
    [x, y0] = cur.at(-1);
  }
  return pts;
};
out(
  "shapes.json",
  JSON.stringify({ letters, hebrew: h.paths.map((p) => flat(T(p, 0, 764 - h.h).toSVGString())), W }),
);
// proof: masks, small sizes, one colour, light and dark
png("proof.png", 1500, 1180, (g) => {
  g.fillStyle = "#e9e6f1";
  g.fillRect(0, 0, 1500, 1180);
  const put = (d, x, y1, w, col) => {
    g.save();
    const k = w / W;
    g.translate(x, y1);
    g.scale(k, k);
    g.translate(0, 232);
    g.fillStyle = col;
    g.fill(P(d));
    g.restore();
  };
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 750, 360);
  g.fillStyle = INK;
  g.fillRect(750, 0, 750, 360);
  put(word + heb, 90, 80, 570, INK);
  put(word + heb, 840, 80, 570, CREAM);
  g.fillStyle = "#fff";
  g.fillRect(0, 360, 750, 190);
  g.fillStyle = RUST;
  g.fillRect(750, 360, 750, 190);
  put(word, 90, 390, 380, INK);
  put(word, 560, 400, 110, INK);
  put(word, 840, 390, 380, CREAM);
  put(word, 1310, 400, 110, CREAM);
  const ic = (x, y1, s, mask, bg = RUST, fg = CREAM, k = 2 / 3) => {
    g.save();
    g.beginPath();
    mask === "round" ? g.arc(x + s / 2, y1 + s / 2, s / 2, 0, 7) : g.roundRect(x, y1, s, s, mask);
    g.clip();
    g.fillStyle = bg;
    g.fillRect(x, y1, s, s);
    g.translate(x, y1);
    g.fillStyle = fg;
    g.fill(P(icon(s, s * k)));
    g.restore();
  };
  ic(40, 590, 300, 90);
  ic(380, 590, 300, "round");
  ic(720, 590, 300, 0);
  ic(1060, 590, 180, "round", "#cfe0ff", "#1d3a78");
  ic(1270, 590, 180, "round", "#26324a", "#c5d6ff");
  let x = 1060;
  for (const s of [96, 72, 48, 32, 24]) {
    ic(x, 800, s, "round");
    x += s + 18;
  }
  x = 40;
  for (const s of [96, 72, 48, 32, 24, 16]) {
    ic(x, 930, s, s * 0.25);
    x += s + 18;
  }
});
png("search-mark.png", 700, 700, (g) => {
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 700, 700);
  g.fillStyle = "#000";
  g.fill(P(icon(700, 480)));
});
