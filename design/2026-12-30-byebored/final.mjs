// The name Byebored in the look of logo 52: every file of the word.   node final.mjs [FOLDER]
// The first b is the maze with the diamond, as on the icon. The second one is plain, so that the eye learns from it what the first one is.
import fs from "node:fs";
import { createRequire } from "node:module";
import { hebrew, P, T } from "../2026-12-30-logos/mark.mjs";

const { createCanvas } = createRequire(new URL("../2026-12-30-logos/mark.mjs", import.meta.url))(
  "@napi-rs/canvas",
);
const DIR = process.argv[2] ?? ".";
const INK = "#14102b";
const CREAM = "#ffe9c9";
const RUST = "#a83a1c";
const S = 92; // the ribbon

// Every outline turns clockwise, and every hole the other way.
const maze = [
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
const gem = [
  [322, 162],
  [372, 212],
  [322, 262],
  [272, 212],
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
const o = [
  [230, -4],
  [460, 123],
  [460, 377],
  [230, 504],
  [0, 377],
  [0, 123],
];
const hole = [
  [230, 102],
  [S, 178],
  [S, 322],
  [230, 398],
  [368, 322],
  [368, 178],
];
const b = [[0, -232], [S, -232], [S, 72], ...o.slice(0, 5)];
const d = b.map(([x, z]) => [460 - x, z]).reverse();
const e = [
  [230, -4],
  [460, 123],
  [460, 289],
  [S, 289],
  [S, 322],
  [230, 398],
  [326, 345],
  [370, 426],
  [230, 504],
  [0, 377],
  [0, 123],
];
const eye = [
  [230, 102],
  [S, 178],
  [S, 203],
  [368, 203],
  [368, 178],
];
// The letter, its width, and the space after it. A small breath after "bye" keeps the two words apart.
const LETTERS = [
  [[maze, gem], 724, 40],
  [[y], 460, 76],
  [[e, eye], 460, 134],
  [[b, hole], 460, 76],
  [[o, hole], 460, 76],
  [[r], 342, -14],
  [[e, eye], 460, 64],
  [[d, hole], 460, 0],
];
const r1 = (v) => +v.toFixed(1);
const poly = (pts) => `M${pts.map((p) => p.map(r1).join(" ")).join("L")}Z`;
let W = 0;
const letters = LETTERS.map(([shapes, w, gap]) => {
  const at = W;
  W += w + gap;
  return shapes.map((q) => q.map(([x, z]) => [x + at, z]));
});
const word = letters.flat().map(poly).join("");
// The Hebrew line starts after the tail of the y, one ribbon below the word.
const LOW = 832;
const HX = 764 + 460 + S;
const h = hebrew(W - HX);
const lines = h.paths.map((p) => T(p, HX, LOW - h.h).toSVGString());
const heb = lines.map((p) => p.replace(/\d+\.\d+/g, (v) => r1(+v))).join("");

const out = (name, s) => {
  const f = `${DIR}/${name}`;
  fs.mkdirSync(f.replace(/[^/]*$/, "") || ".", { recursive: true });
  fs.writeFileSync(f, s);
};
const png = (f, w, hh, draw) => {
  const c = createCanvas(w, hh);
  draw(c.getContext("2d"));
  out(f, c.toBuffer("image/png"));
};
const M = S; // free space around the word: one ribbon
const full = [-M, -232 - M, W + 2 * M, 232 + LOW + 2 * M];
for (const [name, col] of [
  ["on-light", INK],
  ["on-dark", CREAM],
  ["black", "#000000"],
  ["white", "#ffffff"],
])
  for (const [kind, q, title] of [
    ["word", word, "Byebored"],
    ["word-hebrew", word + heb, "Byebored, המקום שלך ללמוד בכיף"],
  ]) {
    out(
      `logo/${kind}-${name}.svg`,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${full.map(r1).join(" ")}"><title>${title}</title><path fill="${col}" d="${q}"/></svg>\n`,
    );
    png(`logo/${kind}-${name}.png`, 3000, Math.round((3000 * full[3]) / full[2]), (g) => {
      const k = 3000 / full[2];
      g.scale(k, k);
      g.translate(-full[0], -full[1]);
      g.fillStyle = col;
      g.fill(P(q));
    });
  }

// The outlines for the stone sign, curves flattened
const flat = (s) => {
  const all = [];
  let cur = [];
  let at = [0, 0];
  for (const m of s.matchAll(/([MLCQZ])([^MLCQZ]*)/g)) {
    const v = (m[2].match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
    if (m[1] === "Z") {
      all.push(cur);
      cur = [];
      continue;
    }
    if (m[1] === "M") cur = [v];
    else if (m[1] === "L") cur.push(v);
    else {
      const p = [at];
      for (let i = 0; i < v.length; i += 2) p.push([v[i], v[i + 1]]);
      for (let i = 1; i <= 10; i++) {
        let q = p;
        const t = i / 10;
        while (q.length > 1) q = q.slice(1).map((a, j) => [0, 1].map((k) => q[j][k] * (1 - t) + a[k] * t));
        cur.push(q[0]);
      }
    }
    at = cur.at(-1);
  }
  return all;
};
out("shapes.json", JSON.stringify({ letters, hebrew: lines.map(flat), W }));

// All of it on one sheet: light, dark, on the brand's red, and small
png("sheet.png", 1800, 1240, (g) => {
  const put = (q, x, z, w, col) => {
    g.save();
    g.translate(x, z);
    g.scale(w / W, w / W);
    g.translate(0, 232);
    g.fillStyle = col;
    g.fill(P(q));
    g.restore();
  };
  for (const [x, z, w, hh, col] of [
    [0, 0, 1800, 520, "#ffffff"],
    [0, 520, 900, 360, INK],
    [900, 520, 900, 360, RUST],
    [0, 880, 1800, 360, "#f3eee6"],
  ]) {
    g.fillStyle = col;
    g.fillRect(x, z, w, hh);
  }
  put(word + heb, 200, 95, 1400, INK);
  put(word + heb, 120, 620, 660, CREAM);
  put(word + heb, 1020, 620, 660, CREAM);
  let x = 120;
  for (const w of [520, 360, 240, 160, 96]) {
    put(word, x, 1000, w, INK);
    x += w + 60;
  }
});
console.log("width", W, "height of the Hebrew line", r1(h.h));
