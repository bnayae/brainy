// Graffiti, murals, posters and street signs for the city. Everything is drawn here, in code.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createCanvas, GlobalFonts, Path2D } from "@napi-rs/canvas";

const require = createRequire(import.meta.url);
const reg = (pkg, name, w = 400, sets = ["latin"]) => {
  for (const s of sets)
    GlobalFonts.registerFromPath(
      require.resolve(`@fontsource/${pkg}/files/${pkg}-${s}-${w}-normal.woff2`),
      `${name}${s === "hebrew" ? "H" : ""}`,
    );
};
reg("fredoka", "Fat", 700, ["latin", "hebrew"]);
reg("rubik", "Rb", 900, ["latin", "hebrew"]);
reg("rubik", "Neon", 500, ["latin", "hebrew"]);
reg("rubik-wet-paint", "Wet", 400, ["latin", "hebrew"]);
reg("rubik-spray-paint", "Spray", 400, ["latin", "hebrew"]);
reg("sedgwick-ave-display", "Hand");
reg("permanent-marker", "Marker");
reg("bangers", "Bang");
const F = (n, px) => `${px}px ${n}, ${n}H`;
const out = new URL("./tex/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
let seed = 7;
const R = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
/** Fades everything near the edge of the canvas, so that sprayed clouds never end in a straight line. */
function feather(c, m = 150) {
  const x = c.getContext("2d");
  x.save();
  x.globalCompositeOperation = "destination-out";
  for (const [x0, y0, x1, y1] of [
    [0, 0, m, 0],
    [c.width, 0, c.width - m, 0],
    [0, 0, 0, m],
    [0, c.height, 0, c.height - m],
  ]) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "#000");
    g.addColorStop(1, "#0000");
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
  }
  x.restore();
}
const save = (name, c) => writeFileSync(`${out}${name}.png`, c.toBuffer("image/png"));
const cv = (w, h) => {
  const c = createCanvas(w, h);
  return [c, c.getContext("2d")];
};

function mist(x, cx, cy, r, color, n = 900, s = 2.2) {
  x.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283,
      d = r * R() ** 0.6 * (0.9 + R() * 0.5);
    x.globalAlpha = 0.15 + R() * 0.65;
    x.beginPath();
    x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7, R() * s + 0.3, 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;
}
function soft(x, cx, cy, r, color, a = 0.5) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  x.globalAlpha = a;
  x.fillStyle = g;
  x.fillRect(cx - r, cy - r, r * 2, r * 2);
  x.globalAlpha = 1;
}
function drip(x, px, py, len, w, color) {
  x.strokeStyle = x.fillStyle = color;
  x.lineWidth = w;
  x.lineCap = "round";
  x.beginPath();
  x.moveTo(px, py);
  x.lineTo(px + (R() - 0.5) * 3, py + len);
  x.stroke();
  x.beginPath();
  x.arc(px, py + len, w * 0.85, 0, 7);
  x.fill();
}
function star(x, cx, cy, r, color = "#fff", k = 0.13) {
  x.fillStyle = color;
  x.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      q = i % 2 ? r * k : r;
    x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  x.closePath();
  x.fill();
}

/** A full piece: fat letters that lean on each other, 3D sides, a dark line, a glow, a cloud, shine and drips. */
function piece(name, text, o) {
  const {
    W = 2400,
    H = 1100,
    size = 620,
    font = "Fat",
    grad,
    side = "#120a2a",
    line = "#0b0716",
    glow = "#ffffff",
    cloud,
    over = 0.8,
    lean = 0.05,
    jump = 0.05,
    fat = 34,
    deep = 46,
    y = 0.66,
    halo = 30,
  } = o;
  const [c, x] = cv(W, H);
  const [m, mx] = cv(W, H);
  const letters = [...text].map((ch, i) => ({
    ch,
    r: (R() - 0.5) * 2 * lean + (i % 2 ? lean * 0.5 : -lean * 0.5),
    dy: (i % 2 ? -1 : 1) * jump * size * (0.5 + R() * 0.5),
    s: 0.94 + R() * 0.16,
  }));
  x.font = F(font, size);
  const ws = letters.map((l) => x.measureText(l.ch).width * l.s);
  const total = ws.reduce((a, b) => a + b, 0) * over;
  let px = W / 2 - total / 2;
  letters.forEach((l, i) => {
    l.x = px + (ws[i] * over) / 2;
    px += ws[i] * over;
  });
  const each = (cx, fn) => {
    for (const l of letters) {
      cx.save();
      cx.translate(l.x, H * y + l.dy);
      cx.rotate(l.r);
      cx.scale(l.s, l.s * 1.06);
      cx.font = F(font, size);
      cx.textAlign = "center";
      cx.lineJoin = "round";
      fn(l, cx);
      cx.restore();
    }
  };
  if (cloud) {
    for (let i = 0; i < 26; i++) {
      const a = letters[Math.floor(R() * letters.length)];
      soft(
        x,
        a.x + (R() - 0.5) * size * 0.7,
        H * y - size * 0.3 + (R() - 0.5) * size * 1.0,
        size * (0.3 + R() * 0.28),
        cloud[i % cloud.length],
        0.75,
      );
    }
    mist(x, W / 2, H * 0.5, W * 0.42, cloud[0], 2600, 3);
    x.fillStyle = cloud[1];
    for (const l of letters)
      for (let i = 0; i < 4; i++) {
        x.beginPath();
        x.arc(
          l.x + (R() - 0.5) * size * 0.75,
          H * y - size * 0.32 + (R() - 0.5) * size * 1.0,
          size * (0.12 + R() * 0.12),
          0,
          7,
        );
        x.fill();
      }
  }
  each(x, (l, q) => {
    q.lineWidth = fat * 2 + deep * 0.9 + halo * 2;
    q.strokeStyle = glow;
    q.translate(deep * 0.35, deep * 0.35);
    q.strokeText(l.ch, 0, 0);
  });
  for (let d = deep; d >= 0; d -= 2)
    each(x, (l, q) => {
      q.lineWidth = fat * 2;
      q.strokeStyle = d > deep - 6 ? line : side;
      q.rotate(-l.r);
      q.translate(d, d);
      q.rotate(l.r);
      q.strokeText(l.ch, 0, 0);
    });
  // each letter: its line, its fill, its shine
  for (const [i, l] of letters.entries()) {
    const one = (cx, fn) => {
      cx.save();
      cx.translate(l.x, H * y + l.dy);
      cx.rotate(l.r);
      cx.scale(l.s, l.s * 1.06);
      cx.font = F(font, size);
      cx.textAlign = "center";
      cx.lineJoin = "round";
      fn(cx);
      cx.restore();
    };
    one(x, (q) => {
      q.lineWidth = fat * 2;
      q.strokeStyle = line;
      q.strokeText(l.ch, 0, 0);
    });
    mx.globalCompositeOperation = "source-over";
    mx.clearRect(0, 0, W, H);
    one(mx, (q) => {
      q.fillStyle = q.strokeStyle = "#fff";
      q.lineWidth = fat * 0.9;
      q.fillText(l.ch, 0, 0);
      q.strokeText(l.ch, 0, 0);
    });
    mx.globalCompositeOperation = "source-in";
    const g = mx.createLinearGradient(
      l.x - size * 0.1,
      H * y - size * 0.75,
      l.x + size * 0.12,
      H * y + size * 0.12,
    );
    const cols = Array.isArray(grad[0]) ? grad[i % grad.length] : grad;
    for (const [j, k] of cols.entries()) g.addColorStop(j / (cols.length - 1), k);
    mx.fillStyle = g;
    mx.fillRect(0, 0, W, H);
    mx.globalCompositeOperation = "source-atop";
    // halftone at the foot
    for (let r = 0; r < 13; r++)
      for (let k = -14; k < 15; k++) {
        const yy = H * y + size * 0.13 - r * size * 0.032;
        mx.fillStyle = cols.at(-1);
        mx.globalAlpha = 0.55;
        mx.beginPath();
        mx.arc(l.x + (k + (r % 2) / 2) * size * 0.037, yy, Math.max(0, (13 - r) * size * 0.0014), 0, 7);
        mx.fill();
      }
    mx.globalAlpha = 1;
    for (let k = 0; k < 5; k++) {
      mx.globalAlpha = 0.25;
      mx.strokeStyle = "#fff";
      mx.lineWidth = size * (0.012 + R() * 0.02);
      const q = l.x - size * 0.4 + R() * size * 0.8;
      mx.beginPath();
      mx.moveTo(q, H * y - size);
      mx.lineTo(q - size * 0.35, H * y + size * 0.3);
      mx.stroke();
    }
    for (let k = 0; k < 6; k++) {
      mx.globalAlpha = 0.45;
      mx.strokeStyle = "#fff";
      mx.lineWidth = 5;
      mx.beginPath();
      mx.arc(l.x + (R() - 0.5) * size * 0.6, H * y - R() * size * 0.6, size * (0.015 + R() * 0.03), 0, 7);
      mx.stroke();
    }
    mx.globalAlpha = 1;
    x.drawImage(m, 0, 0);
    // shine: a light line inside the upper left edge
    mx.globalCompositeOperation = "source-over";
    mx.clearRect(0, 0, W, H);
    one(mx, (q) => {
      q.strokeStyle = "#fff";
      q.lineWidth = fat * 0.42;
      q.strokeText(l.ch, 0, 0);
    });
    mx.globalCompositeOperation = "destination-out";
    one(mx, (q) => {
      q.translate(-size * 0.022, -size * 0.022);
      q.fillStyle = q.strokeStyle = "#000";
      q.lineWidth = fat * 0.55;
    });
    mx.save();
    mx.beginPath();
    mx.moveTo(l.x + size * 0.5, H * y - size);
    mx.lineTo(l.x + size * 0.6, H * y + size * 0.5);
    mx.lineTo(l.x - size * 0.6, H * y + size * 0.5);
    mx.lineTo(l.x - size * 0.5, H * y - size * 0.16);
    mx.closePath();
    mx.fill();
    mx.restore();
    x.globalAlpha = 0.9;
    x.drawImage(m, 0, 0);
    x.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i++) {
    const l = letters[Math.floor(R() * letters.length)];
    drip(
      x,
      l.x + (R() - 0.5) * size * 0.5,
      H * y + size * 0.1,
      size * (0.1 + R() * 0.24),
      5 + R() * 6,
      i % 3 ? line : grad.flat().at(-1),
    );
  }
  for (let i = 0; i < 7; i++) {
    const l = letters[Math.floor(R() * letters.length)];
    star(x, l.x + (R() - 0.5) * size * 0.8, H * y - size * (0.25 + R() * 0.5), size * (0.05 + R() * 0.09));
  }
  mist(x, W * 0.5, H * 0.5, W * 0.42, glow, 700, 2.4);
  feather(c);
  o.after?.(x, W, H, letters);
  save(name, c);
}
const crown = (x, cx, cy, s, color = "#ffd21f") => {
  x.save();
  x.translate(cx, cy);
  x.rotate(-0.12);
  x.lineJoin = "round";
  x.beginPath();
  for (const [a, b] of [
    [-1, 0.5],
    [-1.15, -0.5],
    [-0.5, 0],
    [0, -0.8],
    [0.5, 0],
    [1.15, -0.5],
    [1, 0.5],
  ])
    x.lineTo(a * s, b * s);
  x.closePath();
  x.lineWidth = s * 0.22;
  x.strokeStyle = "#0b0716";
  x.stroke();
  x.fillStyle = color;
  x.fill();
  x.restore();
};
/** The name as a graffiti piece: the letters of the logo itself, sprayed. The outlines come from the logo's own file. */
function sprayed(name) {
  const W = 2400;
  const H = 1100;
  const { letters, W: long } = JSON.parse(
    readFileSync(new URL("../../2026-12-30-byebored/shapes.json", import.meta.url), "utf8"),
  );
  const [c, x] = cv(W, H);
  const [m, mx] = cv(W, H);
  const k = 2040 / long;
  const cols = [
    ["#fff36b", "#ffb21f", "#ff5a3c"],
    ["#9dfff0", "#19c9d6", "#1668d8"],
    ["#ffb3ec", "#ff4fa3", "#a42bd6"],
  ];
  const L = letters.map((shapes, i) => {
    const xs = shapes.flat().map((p) => p[0]);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const path = new Path2D(
      shapes.map((q) => `M${q.map((p) => `${p[0] - mid} ${p[1] - 250}`).join("L")}Z`).join(""),
    );
    return { path, x: 172 + mid * k, y: 560 + (i % 2 ? -14 : 12), r: (i % 2 ? -1 : 1) * 0.022 };
  });
  const each = (q, fn) => {
    for (const l of L) {
      q.save();
      q.translate(l.x, l.y);
      q.rotate(l.r);
      q.scale(k, k);
      q.lineJoin = "round";
      fn(l, q);
      q.restore();
    }
  };
  x.save();
  x.translate(W / 2, H / 2);
  x.rotate(-0.035);
  x.translate(-W / 2, -H / 2);
  for (let i = 0; i < 34; i++)
    soft(x, 200 + R() * 2000, 540 + (R() - 0.5) * 420, 170 + R() * 190, i % 2 ? "#2b1a66" : "#1a1140", 0.75);
  mist(x, W / 2, 550, W * 0.42, "#1a1140", 2600, 3);
  x.fillStyle = "#2b1a66";
  for (const l of L)
    for (let i = 0; i < 3; i++) {
      x.beginPath();
      x.arc(l.x + (R() - 0.5) * 300, 540 + (R() - 0.5) * 460, 60 + R() * 80, 0, 7);
      x.fill();
    }
  const ring = (w, color, d = 0) =>
    each(x, (l, q) => {
      q.translate(d / k, d / k);
      q.lineWidth = w / k;
      q.strokeStyle = color;
      q.stroke(l.path);
    });
  ring(128, "#f4fbff", 16);
  for (let d = 40; d >= 0; d -= 2) ring(62, d > 34 ? "#0b0716" : "#120a2a", d);
  for (const [i, l] of L.entries()) {
    const one = (fn) => {
      mx.save();
      mx.translate(l.x, l.y);
      mx.rotate(l.r);
      mx.scale(k, k);
      mx.lineJoin = "round";
      fn(mx);
      mx.restore();
    };
    mx.globalCompositeOperation = "source-over";
    mx.clearRect(0, 0, W, H);
    one((q) => {
      q.fillStyle = q.strokeStyle = "#fff";
      q.lineWidth = (i ? 26 : 5) / k; // the maze needs its way to stay open
      q.stroke(l.path);
      q.fill(l.path);
    });
    mx.globalCompositeOperation = "source-in";
    const g = mx.createLinearGradient(l.x - 40, 300, l.x + 50, 760);
    const t = cols[i % 3];
    for (const [j, q] of t.entries()) g.addColorStop(j / 2, q);
    mx.fillStyle = g;
    mx.fillRect(0, 0, W, H);
    mx.globalCompositeOperation = "source-atop";
    for (let r = 0; r < 13; r++)
      for (let n = -14; n < 15; n++) {
        mx.fillStyle = t[2];
        mx.globalAlpha = 0.55;
        mx.beginPath();
        mx.arc(l.x + (n + (r % 2) / 2) * 17, 720 - r * 15, (13 - r) * 0.75, 0, 7);
        mx.fill();
      }
    for (let n = 0; n < 5; n++) {
      const q = l.x - 200 + R() * 400;
      mx.globalAlpha = 0.25;
      mx.strokeStyle = "#fff";
      mx.lineWidth = 6 + R() * 9;
      mx.beginPath();
      mx.moveTo(q, 200);
      mx.lineTo(q - 170, 900);
      mx.stroke();
    }
    // a light edge on the upper left
    mx.globalAlpha = 0.9;
    one((q) => {
      q.strokeStyle = "#fff";
      q.lineWidth = 9 / k;
      q.save();
      q.clip(l.path);
      q.translate(5 / k, 5 / k);
      q.stroke(l.path);
      q.restore();
    });
    mx.globalAlpha = 1;
    x.drawImage(m, 0, 0);
  }
  for (let i = 0; i < 10; i++) {
    const l = L[Math.floor(R() * L.length)];
    drip(x, l.x + (R() - 0.5) * 200, 690, 60 + R() * 130, 4 + R() * 5, i % 3 ? "#0b0716" : "#a42bd6");
  }
  for (let i = 0; i < 9; i++) {
    const l = L[Math.floor(R() * L.length)];
    star(x, l.x + (R() - 0.5) * 260, 400 + R() * 260, 26 + R() * 44);
  }
  x.restore();
  mist(x, W * 0.5, H * 0.5, W * 0.42, "#f4fbff", 700, 2.4);
  feather(c, 110);
  crown(x, L[0].x - 90, 330, 62);
  save(name, c);
}
sprayed("name");
piece("half", "1/2", {
  W: 1700,
  H: 1150,
  size: 720,
  font: "Rb",
  grad: [
    ["#ffef7a", "#ff9d1f", "#ff3d5a"],
    ["#ffffff", "#b9f6ff", "#28b6ff"],
    ["#b6ffd6", "#18d69a", "#0b7fbf"],
  ],
  cloud: ["#ff3d7f", "#5b1fa8"],
  over: 0.86,
  y: 0.72,
});
piece("three4", "3/4", {
  W: 1700,
  H: 1150,
  size: 720,
  font: "Rb",
  grad: [
    ["#c9ff5e", "#3fdc6b", "#0b8f86"],
    ["#fff", "#ffe1f3", "#ff6ab8"],
    ["#ffe36b", "#ff8a1f", "#e8286b"],
  ],
  cloud: ["#12b9c9", "#15307a"],
  over: 0.86,
  y: 0.72,
});
piece("seven8", "7×8=56", {
  W: 2900,
  H: 1050,
  size: 640,
  font: "Rb",
  grad: [
    ["#8ff7ff", "#1fa9ff", "#4b2bd6"],
    ["#fff27a", "#ffb01f", "#ff5a1f"],
  ],
  cloud: ["#ff2f87", "#3a1470"],
  over: 0.9,
  y: 0.7,
});
piece("pi", "π", {
  W: 1200,
  H: 1100,
  size: 950,
  font: "Rb",
  grad: [["#ffd1f5", "#ff4fb4", "#7a22e0"]],
  cloud: ["#ffd21f", "#ff7a1f"],
  y: 0.74,
});
piece("sigma", "Σx²", {
  W: 1700,
  H: 1100,
  size: 680,
  font: "Rb",
  grad: [
    ["#e2ff6b", "#58e05a", "#0a8f7c"],
    ["#ffc4e6", "#ff4f8f", "#a3209c"],
  ],
  cloud: ["#1fc4e6", "#123a8f"],
  over: 0.88,
  y: 0.7,
});
piece("div", "72:3", {
  W: 2300,
  H: 1100,
  size: 700,
  font: "Rb",
  grad: [
    ["#fff36b", "#ff9a1f", "#ff3b3b"],
    ["#a6fff2", "#1fd0d6", "#1a5fe0"],
  ],
  cloud: ["#7a2bff", "#20105a"],
  over: 0.9,
  y: 0.7,
});

// Fast tags and formulas in marker and spray
function tags(name, W, H, list, bg) {
  const [c, x] = cv(W, H);
  if (bg) {
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
  }
  for (const [t, px, py, s, color, font = "Hand", r = 0, d = 0] of list) {
    x.save();
    x.translate(px, py);
    x.rotate(r);
    x.font = F(font, s);
    x.textAlign = "center";
    x.fillStyle = color;
    x.globalAlpha = 0.25;
    for (let k = 0; k < 5; k++) x.fillText(t, (R() - 0.5) * s * 0.05, (R() - 0.5) * s * 0.05);
    x.globalAlpha = 1;
    x.fillText(t, 0, 0);
    const w = x.measureText(t).width;
    x.restore();
    mist(x, px, py - s * 0.3, w * 0.5, color, 160, 1.8);
    for (let k = 0; k < d; k++)
      drip(x, px + (R() - 0.5) * w * 0.7, py, s * (0.2 + R() * 0.7), 3 + R() * 3, color);
  }
  save(name, c);
}
tags("tags1", 1600, 1000, [
  ["y = ax + b", 520, 200, 190, "#ffffff", "Hand", -0.05, 2],
  ["π", 1240, 330, 360, "#ff3f9b", "Marker", 0.1, 3],
  ["√2", 260, 520, 230, "#ffe14a", "Hand", -0.12, 2],
  ["∞", 720, 560, 300, "#27d6e8", "Marker", 0, 2],
  ["E=mc²", 1180, 700, 210, "#ffffff", "Hand", -0.06, 1],
  ["½+½=1", 420, 860, 180, "#7dff6b", "Marker", 0.03, 1],
  ["חושב", 980, 910, 170, "#ff9a2e", "Spray", -0.04],
]);
tags("tags2", 1600, 700, [
  ["Σ", 220, 360, 380, "#27d6e8", "Marker", -0.05, 3],
  ["a²+b²=c²", 860, 260, 230, "#111111", "Hand", -0.05, 1],
  ["שווה", 1260, 520, 230, "#ff3f9b", "Wet", 0.02],
  ["3×4", 700, 560, 220, "#ffd21f", "Marker", 0.08, 2],
]);
tags("marker", 1800, 900, [
  ["∫", 150, 420, 420, "#f7f7f2", "Rb"],
  ["x² − 1 = (x−1)(x+1)", 960, 200, 130, "#f7f7f2", "Hand", -0.02],
  ["∠ 90°", 500, 420, 150, "#f7f7f2", "Hand", 0.03],
  ["C = 2πr", 1300, 430, 170, "#f7f7f2", "Hand", -0.03],
  ["12 = 3·4 = 2·6", 640, 640, 140, "#f7f7f2", "Hand", 0.02],
  ["0.5 = 50%", 1460, 640, 120, "#f7f7f2", "Hand", -0.05],
  ["1, 1, 2, 3, 5, 8, 13", 700, 830, 130, "#f7f7f2", "Hand", 0],
]);

// The geometry mural: a tiger made only of triangles
{
  const W = 2000,
    H = 2000;
  const [c, x] = cv(W, H);
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#1b1147");
  g.addColorStop(0.5, "#5b1f8f");
  g.addColorStop(1, "#ff4f7a");
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  // a field of triangles behind
  for (let j = 0; j < 11; j++)
    for (let i = -1; i < 22; i++) {
      const s = 190,
        X = (i * s) / 2,
        Y = j * s * 0.95;
      x.globalAlpha = 0.05 + R() * 0.32;
      x.fillStyle = ["#ff7a59", "#29d3e6", "#ffd21f", "#8f4bff", "#0f0a2e"][Math.floor(R() * 5)];
      x.beginPath();
      if ((i + j) % 2) {
        x.moveTo(X, Y);
        x.lineTo(X + s, Y);
        x.lineTo(X + s / 2, Y + s * 0.95);
      } else {
        x.moveTo(X, Y + s * 0.95);
        x.lineTo(X + s, Y + s * 0.95);
        x.lineTo(X + s / 2, Y);
      }
      x.closePath();
      x.fill();
    }
  x.globalAlpha = 1;
  // half a face, mirrored. Points in units, x to the right of the middle
  const P = {
    top: [0, -6.2],
    br: [1.6, -5.6],
    earIn: [2.6, -5.9],
    ear: [4.7, -8.3],
    earOut: [5.4, -5.0],
    tmp: [5.0, -3.2],
    eyeO: [3.7, -2.2],
    eyeI: [1.35, -1.35],
    brow: [2.5, -3.2],
    mid: [0, -3.4],
    nb: [0.8, -1.6],
    nose: [0.95, 2.2],
    noseT: [0, 1.75],
    noseB: [0, 3.1],
    ck: [3.3, 0.2],
    ckO: [5.7, -0.4],
    jaw: [5.2, 2.4],
    muz: [2.6, 2.3],
    muzB: [2.2, 4.3],
    mouth: [0, 3.9],
    chin: [0, 5.9],
    chinO: [1.7, 5.7],
    jawB: [3.7, 4.8],
    fur: [6.4, 1.6],
    fur2: [5.0, 4.6],
    eyeB: [2.4, -0.9],
    furT: [6.3, -2.4],
  };
  const T = [
    ["top", "br", "mid", "#ff9a2e"],
    ["br", "earIn", "brow", "#ffb84a"],
    ["br", "brow", "mid", "#f47a1f"],
    ["earIn", "ear", "earOut", "#ff7a1f"],
    ["earIn", "earOut", "tmp", "#241542"],
    ["earIn", "tmp", "brow", "#ffa634"],
    ["tmp", "brow", "eyeO", "#e8601a"],
    ["brow", "eyeO", "eyeI", "#140b2b"],
    ["mid", "brow", "eyeI", "#ffc65c"],
    ["mid", "eyeI", "nb", "#ff8f26"],
    ["mid", "nb", "nose", "#ffd98a"],
    ["mid", "nose", "noseT", "#fff0c9"],
    ["nb", "eyeI", "eyeB", "#e8601a"],
    ["nb", "eyeB", "ck", "#ff9a2e"],
    ["nb", "ck", "nose", "#f47a1f"],
    ["eyeB", "eyeO", "ck", "#ffc65c"],
    ["eyeO", "tmp", "ckO", "#241542"],
    ["tmp", "furT", "ckO", "#ff8f26"],
    ["eyeO", "ckO", "ck", "#ffb84a"],
    ["ck", "ckO", "jaw", "#fff0dc"],
    ["ck", "jaw", "muz", "#ffd0a0"],
    ["ck", "muz", "nose", "#ffe9cf"],
    ["nose", "muz", "mouth", "#ffffff"],
    ["muz", "muzB", "mouth", "#e9e2f5"],
    ["muz", "jaw", "jawB", "#241542"],
    ["muz", "jawB", "muzB", "#ffb84a"],
    ["muzB", "jawB", "chinO", "#ff8f26"],
    ["mouth", "muzB", "chinO", "#ffffff"],
    ["mouth", "chinO", "chin", "#d9cfee"],
    ["noseT", "nose", "noseB", "#ff4f8f"],
    ["nose", "mouth", "noseB", "#8f1f5f"],
    ["ckO", "fur", "jaw", "#ff7a1f"],
    ["jaw", "fur2", "jawB", "#fff0dc"],
    ["earOut", "furT", "tmp", "#ffb84a"],
  ];
  const u = 122,
    cx = W / 2,
    cy = H * 0.53;
  for (const s of [1, -1]) {
    for (const [a, b, d, col] of T) {
      x.beginPath();
      for (const k of [a, b, d]) x.lineTo(cx + s * P[k][0] * u, cy + P[k][1] * u);
      x.closePath();
      x.fillStyle = col;
      x.fill();
      x.fillStyle = s > 0 ? "#2a0a4a" : "#ffffff";
      x.globalAlpha = s > 0 ? 0.13 : 0.05;
      x.fill();
      x.globalAlpha = 1;
      x.strokeStyle = "#150a2e";
      x.lineWidth = 9;
      x.lineJoin = "round";
      x.stroke();
    }
    // eye
    x.fillStyle = "#2ff0d6";
    x.beginPath();
    for (const [a, b] of [
      [1.55, -1.42],
      [2.5, -2.05],
      [3.35, -2.12],
      [2.45, -1.12],
    ])
      x.lineTo(cx + s * a * u, cy + b * u);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = "#150a2e";
    x.beginPath();
    x.ellipse(cx + s * 2.48 * u, cy - 1.6 * u, 26, 46, 0, 0, 7);
    x.fill();
    x.fillStyle = "#fff";
    x.beginPath();
    x.arc(cx + s * 2.48 * u - 14, cy - 1.78 * u, 13, 0, 7);
    x.fill();
    // whiskers
    x.strokeStyle = "#fff";
    x.lineWidth = 7;
    for (const [a, b, d, e] of [
      [2.7, 2.9, 7.0, 2.4],
      [2.7, 3.2, 7.1, 3.5],
      [2.6, 3.5, 6.6, 4.6],
    ]) {
      x.beginPath();
      x.moveTo(cx + s * a * u, cy + b * u);
      x.lineTo(cx + s * d * u, cy + e * u);
      x.stroke();
    }
  }
  for (const [t, a, b, s] of [
    ["60°", 260, 330, 120],
    ["a+b+c=180°", 1480, 240, 105],
    ["90°", 1770, 1760, 130],
    ["△", 210, 1780, 190],
  ]) {
    x.font = F(t === "△" ? "Rb" : "Marker", s);
    x.textAlign = "center";
    x.fillStyle = "#fff";
    x.fillText(t, a, b);
  }
  for (let i = 0; i < 16; i++)
    drip(
      x,
      R() * W,
      H - 160 + R() * 30,
      40 + R() * 90,
      6 + R() * 5,
      ["#ffd21f", "#29d3e6", "#ff4f8f"][i % 3],
    );
  save("tiger", c);
}
// The fractions mural: a big record, cut into equal parts
{
  const W = 1800,
    H = 1800;
  const [c, x] = cv(W, H);
  const cx = 900,
    cy = 900;
  mist(x, cx, cy, 880, "#19c9d6", 5000, 4);
  soft(x, cx, cy, 880, "#1b1147", 0.9);
  const ring = (r0, r1, n, cols, label, rot = -Math.PI / 2, pull = 14) => {
    for (let i = 0; i < n; i++) {
      const a0 = rot + (i * 2 * Math.PI) / n,
        a1 = rot + ((i + 1) * 2 * Math.PI) / n,
        am = (a0 + a1) / 2;
      const ox = Math.cos(am) * pull,
        oy = Math.sin(am) * pull;
      x.beginPath();
      x.arc(cx + ox, cy + oy, r1, a0, a1);
      x.arc(cx + ox, cy + oy, r0, a1, a0, true);
      x.closePath();
      const g = x.createRadialGradient(cx, cy, r0, cx, cy, r1);
      const k = cols[i % cols.length];
      g.addColorStop(0, k[0]);
      g.addColorStop(1, k[1]);
      x.fillStyle = g;
      x.fill();
      x.save();
      x.clip();
      x.globalAlpha = 0.2;
      x.fillStyle = "#fff";
      for (let q = 0; q < 130; q++) {
        x.beginPath();
        x.arc(
          cx + Math.cos(am + (R() - 0.5)) * r1 * R(),
          cy + Math.sin(am + (R() - 0.5)) * r1 * R(),
          R() * 9,
          0,
          7,
        );
        x.fill();
      }
      x.restore();
      x.lineWidth = 20;
      x.strokeStyle = "#0b0716";
      x.stroke();
      if (label) {
        const rm = (r0 + r1) / 2;
        x.font = F("Rb", (r1 - r0) * 0.44);
        x.textAlign = "center";
        x.lineJoin = "round";
        const tx = cx + ox + Math.cos(am) * rm,
          ty = cy + oy + Math.sin(am) * rm + (r1 - r0) * 0.15;
        x.lineWidth = 26;
        x.strokeText(label, tx, ty);
        x.fillStyle = "#fff";
        x.fillText(label, tx, ty);
      }
    }
  };
  x.beginPath();
  x.arc(cx, cy, 860, 0, 7);
  x.fillStyle = "#0b0716";
  x.fill();
  ring(
    600,
    830,
    8,
    [
      ["#ff8a3c", "#ff3d5a"],
      ["#ffd84f", "#ff9a1f"],
    ],
    "⅛",
  );
  ring(
    340,
    590,
    4,
    [
      ["#8ff7ff", "#1f8fff"],
      ["#c08bff", "#6a2be0"],
    ],
    "¼",
  );
  ring(
    90,
    330,
    2,
    [
      ["#b8ff7a", "#1fc47a"],
      ["#ff9ad5", "#ff3f9b"],
    ],
    "½",
  );
  x.beginPath();
  x.arc(cx, cy, 70, 0, 7);
  x.fillStyle = "#fff";
  x.fill();
  x.lineWidth = 18;
  x.strokeStyle = "#0b0716";
  x.stroke();
  for (let i = 0; i < 10; i++)
    drip(
      x,
      300 + R() * 1200,
      1560 + R() * 40,
      60 + R() * 140,
      8 + R() * 6,
      ["#ff3d5a", "#ffd84f", "#1f8fff"][i % 3],
    );
  save("record", c);
}
// Posters
{
  const [c, x] = cv(2000, 700);
  const P = [
    ["#ffd21f", "#111", "7×7", "49"],
    ["#111", "#ff3f9b", "π", "3.14"],
    ["#19c9d6", "#fff", "⅓", "+ ⅓ + ⅓"],
    ["#ff5a3c", "#fff", "△", "180°"],
    ["#f4f1e8", "#1b1147", "∞", "עוד סיבוב"],
  ];
  P.forEach(([bg, fg, a, b], i) => {
    const X = i * 400 + 8,
      w = 384;
    x.save();
    x.translate(X, 10);
    x.fillStyle = bg;
    x.fillRect(0, 0, w, 680);
    x.fillStyle = fg;
    for (let r = 0; r < 14; r++)
      for (let k = 0; k < 20; k++) {
        x.globalAlpha = 0.18;
        x.beginPath();
        x.arc(k * 20 + (r % 2) * 10, 660 - r * 18, 8 - r * 0.5, 0, 7);
        x.fill();
      }
    x.globalAlpha = 1;
    x.textAlign = "center";
    x.font = F("Rb", 270 - a.length * 34);
    x.fillText(a, w / 2, 340);
    x.font = F("Rb", 74);
    x.fillText(b, w / 2, 540, w - 40);
    x.fillRect(30, 580, w - 60, 8);
    x.restore();
  });
  save("posters", c);
}
// Signs
const sign = (name, W, H, bg, fg, text, s, o = {}) => {
  const [c, x] = cv(W, H);
  if (bg) {
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
  }
  x.font = F(o.font ?? "Rb", s);
  x.textAlign = "center";
  x.direction = "rtl";
  x.fillStyle = fg;
  x.fillText(text, W / 2 + (o.dx ?? 0), H / 2 + s * 0.35);
  if (o.border) {
    x.strokeStyle = fg;
    x.lineWidth = 10;
    x.beginPath();
    x.roundRect(14, 14, W - 28, H - 28, 26);
    x.stroke();
  }
  o.draw?.(x, W, H);
  save(name, c);
};
const arrow = (dir) => (x, W, H) => {
  const k = dir;
  x.save();
  x.translate(k > 0 ? W - 120 : 120, H / 2);
  x.scale(k, 1);
  x.lineWidth = 24;
  x.lineCap = x.lineJoin = "round";
  x.strokeStyle = "#fff";
  x.beginPath();
  x.moveTo(-46, 0);
  x.lineTo(46, 0);
  x.moveTo(8, -40);
  x.lineTo(48, 0);
  x.lineTo(8, 40);
  x.stroke();
  x.restore();
};
sign("s_math", 1000, 240, "#0d5c63", "#fff", "חשבון", 150, { border: true, dx: -70, draw: arrow(1) });
sign("s_geo", 1100, 240, "#5b2a9e", "#fff", "גאומטריה", 140, { border: true, dx: 70, draw: arrow(-1) });
const neon = (name, W, H, draw, color, lw = 16) => {
  const [c, x] = cv(W, H);
  x.lineCap = x.lineJoin = "round";
  for (const [w, a, k] of [
    [lw * 2.6, 0.18, color],
    [lw * 1.7, 0.35, color],
    [lw, 1, color],
    [lw * 0.42, 1, "#ffffff"],
  ]) {
    x.globalAlpha = a;
    x.strokeStyle = k;
    x.lineWidth = w;
    draw(x);
  }
  save(name, c);
};
const nt = (t, s, W, H) => (x) => {
  x.font = F("Neon", s);
  x.textAlign = "center";
  x.direction = "rtl";
  x.strokeText(t, W / 2, H / 2 + s * 0.34);
};
neon("n_frac", 1100, 320, nt("שברים", 250, 1100, 320), "#ff8a2e", 13);
neon("n_geo", 1300, 320, nt("גאומטריה", 240, 1300, 320), "#c46bff", 13);
neon(
  "n_mult",
  700,
  700,
  (x) => {
    x.beginPath();
    x.moveTo(180, 180);
    x.lineTo(520, 520);
    x.moveTo(520, 180);
    x.lineTo(180, 520);
    x.stroke();
    x.beginPath();
    x.arc(350, 350, 300, 0, 7);
    x.stroke();
  },
  "#2fe6ff",
  26,
);
neon("n_mine", 1200, 320, nt("האזור שלי", 220, 1200, 320), "#2fe6ff", 12);
neon(
  "n_tri",
  600,
  600,
  (x) => {
    x.beginPath();
    x.moveTo(300, 80);
    x.lineTo(540, 500);
    x.lineTo(60, 500);
    x.closePath();
    x.stroke();
  },
  "#ff4fa3",
  22,
);
neon(
  "n_pi",
  600,
  600,
  (x) => {
    x.beginPath();
    x.moveTo(90, 200);
    x.quadraticCurveTo(140, 130, 220, 130);
    x.lineTo(510, 130);
    x.moveTo(230, 130);
    x.quadraticCurveTo(230, 350, 150, 490);
    x.moveTo(390, 130);
    x.lineTo(390, 420);
    x.quadraticCurveTo(400, 500, 480, 470);
    x.stroke();
  },
  "#ffe14a",
  24,
);
// Container and crate labels, visor faces
for (const [n, t] of [
  ["10", "10"],
  ["1", "1"],
]) {
  const [c, x] = cv(512, 512);
  x.font = F("Rb", n === "10" ? 300 : 340);
  x.textAlign = "center";
  x.fillStyle = "#fff";
  x.fillText(t, 256, 256 + 110);
  save(`l_${n}`, c);
}
for (const [n, a, b] of [
  ["l_q", "1", "4"],
  ["l_h", "1", "2"],
]) {
  const [c, x] = cv(512, 512);
  x.font = F("Rb", 220);
  x.textAlign = "center";
  x.fillStyle = "#fff";
  x.fillText(a, 256, 215);
  x.fillText(b, 256, 470);
  x.beginPath();
  x.roundRect(130, 244, 252, 26, 13);
  x.fill();
  save(n, c);
}
{
  const [c, x] = cv(1024, 512); // the visor: a face made of light
  const px = (i, j, k) => {
    x.fillStyle = k;
    x.beginPath();
    x.roundRect(i * 32 + 3, j * 32 + 3, 26, 26, 6);
    x.fill();
  };
  const face = [
    "................................",
    ".....##..................##.....",
    ".....####..............####.....",
    ".....#####............#####.....",
    "......####............####......",
    "........##............##........",
    "................................",
    "................................",
    ".............#......#...........",
    "..............######............",
  ];
  for (const [j, r] of face.entries())
    for (const [i, ch] of [...r].entries()) if (ch === "#") px(i, j + 2, "#3ff2ff");
  save("visor", c);
}
{
  const [c, x] = cv(700, 700);
  x.font = F("Fat", 620);
  x.textAlign = "center";
  x.fillStyle = "#fff";
  x.fillText("b", 350, 560);
  save("logo_b", c);
}
{
  // road paint: worn arrows and a crossing are made in 3D; here a big fraction for the street
  const [c, x] = cv(700, 1100);
  x.font = F("Rb", 420);
  x.textAlign = "center";
  x.fillStyle = "#fff";
  x.fillText("½", 350, 700);
  save("road_half", c);
}
