// Twenty ideas for the brainy mark, each a word and an icon.   node twenty.mjs
import fs from "node:fs";
import { createRequire } from "node:module";
import {
  And,
  ASC,
  box,
  D,
  DESC,
  disc,
  ell,
  G,
  GAP,
  hebrew,
  line,
  O,
  P,
  rect,
  T,
  U,
  WB,
  WID,
  WN,
  WY,
  X,
} from "./mark.mjs";

const { createCanvas, Path2D } = createRequire(import.meta.url)("@napi-rs/canvas");
export const INK = "#14102b";
const bounds = (parts) =>
  parts
    .map(([p]) => p.computeTightBounds())
    .reduce((a, b) => [
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[2], b[2]),
      Math.max(a[3], b[3]),
    ]);
export const move = (parts, dx, dy = 0, k = 1) => parts.map(([p, c]) => [T(p, dx, dy, k), c]);
// the word: every letter is the plain one unless the idea replaces it. A letter is [parts, width, gap after it].
export function word(own = {}, w = 118) {
  let x = 0;
  const out = [];
  let tail = 0;
  for (const l of "brainy") {
    const o = own[l] ?? {};
    const parts = o.parts ?? (l === "i" ? [[G.i(w)], [G.dot(w)]] : [[G[l](w)]]);
    out.push(...move(parts, x));
    if (l === "y") tail = o.tail ?? x + 92;
    x += (o.width ?? (l === "i" ? w : WID[l])) + (o.gap ?? GAP[l] ?? 0);
  }
  return { parts: out, room: tail };
}
const roundB = "M52 -180 V250 A208 208 0 1 0 207 49",
  W1 = 104;
export const spin = (p, W) => T(p, 0, 0, 1, 180, W / 2, X / 2);
const nail = (x1, y1, x2, y2, k = 1) => {
  const L = Math.hypot(x2 - x1, y2 - y1),
    h = 150 * k,
    p = P(
      `M0 ${-76 * k} C${22 * k} ${-28 * k} ${22 * k} ${28 * k} 0 ${76 * k} C${50 * k} ${62 * k} ${h - 40 * k} ${36 * k} ${h} ${33 * k} L${L} 3 V-3 L${h} ${-33 * k} C${h - 40 * k} ${-36 * k} ${50 * k} ${-62 * k} 0 ${-76 * k} Z`,
    );
  return T(p, x1, y1, 1, (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI);
};
const caps = (set, adv, f) => {
  let x = 0;
  const out = [];
  for (const l of "BRAINY") {
    out.push([T(f ? f(set[l]) : cut(l), x + (l === "A" || l === "Y" ? 20 : 0))]);
    x += adv[l];
  }
  return out;
};
const right = (x) => rect(x, -400, 900, 1500),
  left = (x) => rect(-900 + x, -400, 900, 1500);
const lens = P("M18 250 C130 -78 452 -78 572 250 C452 578 130 578 18 250 Z"),
  lensIn = P("M136 250 C212 84 380 84 456 250 C380 416 212 416 136 250 Z");
const wink = D(G.bSolid(), disc(170, 246, 46), line("M280 272 C312 216 398 216 430 272", 40));
const halfB = D(G.bSolid(), And(G.hole(), right(260))),
  halfA = D(G.aSolid(), And(G.hole(), left(260)));
const ringB = G.b(),
  q4 = rect(260, 250, 600, 600),
  piece = T(And(ringB, q4), 40, 40),
  rest = D(ringB, rect(244, 234, 600, 600));
const tilt = (w = 118, s = 210) => P(`M0 ${X} L${s} 0 H${s + w * 1.08} L${w * 1.08} ${X} Z`);
export const div = (x, y, k) => [
  box(x - 125 * k, y - 46 * k, 250 * k, 92 * k, 0),
  disc(x, y - 148 * k, 60 * k),
  disc(x, y + 148 * k, 60 * k),
];
const root = (x1, w = 88) =>
  And(line(`M-60 246 H22 L118 520 L330 -300 H${x1}`, w, false), rect(-60, -800, 4000, 1300 + O));
const lensB = U(
  D(ell(260, 250, 260, 258), G.hole()),
  T(box(-59, -290, 118, 330, [59, 59, 0, 0]), 122, 62, 1, -25),
);
const joy = [
  [T(rect(-42, -560, 84, 560), 140, 420, 1, 14)],
  [box(0, 376, 300, 124, [62, 62, 0, 0])],
  [disc(278, -136, 104), "acc"],
];
const grow = [44, 66, 92, 120, 142, 162];
const tiles = [
  box(0, ASC, 243, 190, 0),
  box(0, -14, 243, 243, 0),
  box(0, 257, 243, 243, [0, 0, 0, 243]),
  box(271, -14, 243, 243, [0, 243, 0, 0]),
  box(271, 257, 243, 243, [0, 0, 243, 0]),
];
export const spiral = line(
  "M34 -198 V250 A226 224 0 0 0 486 250 A170 224 0 0 0 146 250 A113 116 0 0 0 372 250 A56 76 0 0 0 260 250",
  68,
);
const B2 = (cut) => [
  [D(rect(0, ASC, 118, X - ASC), new Path2D())],
  [And(D(ell(260, 250, 260, 258), G.hole()), right(cut))],
];
export const glyph = {
  B: ["M42 900 V-400", "M-46 -253 L330 -57 L-46 155", "M-46 91 L352 313 L-46 521"],
  R: ["M42 900 V-400", "M-46 -253 L330 -57 L-46 155", "M96 62 L390 760"],
  A: ["M-68 830 L224 -330 L516 830", "M-26 327 L470 206"],
  I: ["M42 900 V-400"],
  N: ["M42 900 V-400", "M20 -290 L394 560", "M372 900 V-400"],
  Y: ["M-60 -400 L224 176 L508 -400", "M224 150 V900"],
};
const span = { B: 700, R: 700, N: 414 };
export const cut = (l) =>
  And(U(...glyph[l].map((d) => line(d, 84, false))), rect(span[l] ? 0 : -80, ASC, span[l] ?? 760, X - ASC));
const nails = {
  B: [
    [60, ASC, 60, 520],
    [150, -168, 430, -22, 0.7],
    [150, 122, 430, -22, 0.7],
    [150, 180, 456, 320, 0.7],
    [150, 468, 456, 320, 0.7],
  ],
  R: [
    [60, ASC, 60, 520],
    [150, -168, 430, -22, 0.7],
    [150, 122, 430, -22, 0.7],
    [230, 200, 440, 520, 0.8],
  ],
  A: [
    [40, X + 6, 250, ASC - 20],
    [460, X + 6, 250, ASC - 20],
    [170, 250, 372, 250, 0.6],
  ],
  I: [[60, ASC, 60, 520]],
  N: [
    [60, ASC, 60, 520],
    [172, -110, 440, 480, 0.85],
    [440, ASC, 440, 520],
  ],
  Y: [
    [30, ASC, 236, 190],
    [450, ASC, 244, 190],
    [240, 190, 240, 520, 0.8],
  ],
};
const wave = P(
  "M0 500 V243 C0 104 104 -8 234 -8 C364 -8 460 104 460 243 V262 C460 340 508 398 575 398 C642 398 690 340 690 262 V0 H808 V512 C808 654 704 764 574 764 H420 V655 H570 C638 655 690 598 690 522 V478 C658 498 620 508 575 508 C440 508 342 396 342 262 V243 C342 164 296 101 234 101 C166 101 118 164 118 243 V500 Z",
);
const plain = word();
export const LOGOS = {
  soft: {
    t: "פתוח ורך",
    g: "פתוח",
    bg: "#5b3df5",
    make: () =>
      word({
        b: { parts: [[line(roundB, W1)]] },
        r: { parts: [[line("M52 448 V250 A208 208 0 0 1 236 44", W1)]], width: 288, gap: 26 },
        a: { parts: [[spin(line("M52 52 V250 A208 208 0 1 0 207 49", W1), WB)]] },
        i: { parts: [[line("M52 52 V448", W1)], [disc(52, -164, 70)]], width: 104 },
        n: { parts: [[line("M52 448 V241 A187 199 0 0 1 426 241 V448", W1)]] },
        y: {
          parts: [
            [line("M52 52 V259 A191 199 0 0 0 294 452", W1)],
            [line("M434 52 V500 A196 196 0 0 1 238 696 H150", W1)],
          ],
        },
      }),
    icon: () => [[line(roundB, 112)]],
  },
  split: {
    t: "גזע וקשת",
    g: "פתוח",
    bg: "#14102b",
    make: () =>
      word({
        b: { parts: B2(156) },
        r: { parts: [[rect(0, 0, 118, X)], [And(G.r(), And(right(156), rect(0, -50, 900, 300)))]] },
        a: {
          parts: B2(156)
            .slice(1)
            .map(([p]) => [spin(p, WB)])
            .concat([[rect(402, 0, 118, X)]]),
        },
        n: { parts: [[rect(0, 0, 118, X)], [And(G.n(), right(156))]] },
        y: {
          parts: [
            [And(spin(G.n(118, WY), WY), left(330))],
            [U(rect(WY - 118, 0, 118, 534), And(G.y(), rect(0, 530, 900, 900)))],
          ],
        },
      }),
    icon: () => B2(160),
  },
  spiral: {
    t: "מבוך",
    g: "פתוח",
    bg: "#0b6e69",
    make: () => word({ b: { parts: [[spiral]] } }, 68),
    icon: () => [[spiral]],
  },
  tilt: {
    t: "i נטויה",
    g: "שבר",
    acc: "#ff4b2b",
    bg: "#ff4b2b",
    make: () =>
      word({
        a: { gap: 62 },
        i: {
          parts: [
            [tilt(), "acc"],
            [disc(334, -150, 78), "acc"],
          ],
          width: 338,
          gap: 50,
        },
      }),
    icon: () => [[tilt(140, 218)], [disc(352, -164, 96)]],
  },
  quarter: {
    t: "רבע יוצא לדרך",
    g: "שבר",
    acc: "#12a77f",
    bg: "#0c8f6b",
    hi: "#b8ffe4",
    make: () => word({ b: { parts: [[rest], [piece, "acc"]], width: 545 } }),
    icon: () => [[rest], [piece, "acc"]],
  },
  halves: {
    t: "חצי ועוד חצי",
    g: "שבר",
    bg: "#ff5d4d",
    make: () => word({ b: { parts: [[halfB]] }, a: { parts: [[halfA]] } }),
    icon: () => [[halfB]],
  },
  tiles: {
    t: "חמישה חלקים",
    g: "שבר",
    bg: "#ffc531",
    on: INK,
    make: () => word({ b: { parts: tiles.map((p) => [p]), width: 514 } }),
    icon: () => tiles.map((p) => [p]),
  },
  wink: {
    t: "קריצה",
    g: "קריצה",
    bg: "#ff2e6c",
    make: () => word({ b: { parts: [[wink]] } }),
    icon: () => [[wink]],
  },
  eye: {
    t: "עין",
    g: "קריצה",
    bg: "#0a6a86",
    make: () =>
      word({
        b: {
          parts: [[D(U(lens, rect(0, ASC, 118, X - ASC)), lensIn)], [disc(300, 250, 64)]],
          width: 572,
          gap: 34,
        },
      }),
    icon: () => [[D(U(lens, rect(0, ASC, 118, X - ASC)), lensIn)], [disc(300, 250, 64)]],
  },
  glyph: {
    t: "חרוט באבן",
    g: "כתב עתיק",
    bg: "#bd4f2a",
    on: "#fff1d8",
    make: () => ({ parts: caps(glyph, { B: 474, R: 424, A: 560, I: 164, N: 492, Y: 450 }, null) }),
    icon: () => [[cut("B")]],
  },
  nails: {
    t: "כתב יתדות",
    g: "כתב עתיק",
    bg: "#14102b",
    on: "#ffd79a",
    make: () => ({
      parts: caps(nails, { B: 520, R: 480, A: 560, I: 200, N: 580, Y: 470 }, (l) =>
        U(...l.map((q) => nail(...q))),
      ),
    }),
    icon: () => [
      [
        U(
          ...nails.B.map(([a, b, c, d, k = 1.1]) =>
            nail(a - (a < 100 ? 40 : 0), b, c + (c > 100 ? 30 : -40), d, k * 1.3),
          ),
        ),
      ],
    ],
  },
  ring: {
    t: "טבעת השם",
    g: "כתב עתיק",
    bg: "#1c4bd6",
    on: "#ffd777",
    make: () => {
      const W = 2790,
        h = 1360;
      return {
        parts: [
          ...plain.parts,
          [D(box(-370, -424, W + 680, h, h / 2), box(-308, -362, W + 556, h - 124, h / 2 - 62))],
          [box(W + 310, -396, 62, h - 56, 31)],
        ],
        under: 1056,
      };
    },
    icon: () => [
      [D(box(-370, -400, 1240, 1080, 540), box(-286, -316, 1072, 912, 456))],
      [box(870, -400, 84, 1080, 42)],
      [T(G.b(150), 0, 24)],
    ],
  },
  power: {
    t: "חזקה",
    g: "מתמטיקה",
    acc: "#0a93b0",
    bg: "#0a93b0",
    hi: "#d9fbff",
    make: () => {
      const o = word({ n: { gap: 52 }, y: { parts: [] } });
      const x = WB + 56 + 292 + 20 + WB + 98 + 118 + 94 + WN + 48;
      return {
        parts: [...o.parts, [T(G.y(150, WY + 20), x, ASC - 60, 0.54), "acc"]],
        under: 610,
        full: x - 40,
      };
    },
    icon: () => [[G.b(126)], [T(G.y(156, WY + 20), 520, -400, 0.62), "acc"]],
  },
  divide: {
    t: "חילוק",
    g: "מתמטיקה",
    bg: "#6d35e8",
    make: () => word({ a: { gap: 70 }, i: { parts: div(125, 250, 1).map((p) => [p]), width: 250, gap: 64 } }),
    icon: () => [[D(G.bSolid(), ...div(262, 250, 0.9))]],
  },
  root: {
    t: "שורש",
    g: "מתמטיקה",
    bg: "#dc1c6e",
    make: () =>
      word({
        b: { gap: 92 },
        r: { parts: [[root(2226)]], width: 300, gap: 44 },
        i: { parts: [[G.i()], [G.dot(100, 59, -128)]] },
      }),
    icon: () => [[root(1010, 96)], [T(G.b(132), 372, 40, 0.92)]],
  },
  wave: {
    t: "גל",
    g: "מתמטיקה",
    bg: "#0b7bd1",
    make: () => {
      const o = word({ n: { parts: [[wave]] }, y: { parts: [], tail: 0 } });
      return { parts: o.parts, room: 2080 };
    },
    icon: () => [[wave]],
  },
  ball: {
    t: "הכדור במשחק",
    g: "משחק",
    acc: "#ff6a13",
    bg: "#ff6a13",
    on: INK,
    hi: "#ffffff",
    make: () => word({ i: { parts: [[G.i()]] }, y: { parts: [[G.y()], [disc(WY / 2, 122, 96), "acc"]] } }),
    icon: () => [[G.b()], [disc(262, -128, 104), "acc"]],
  },
  joy: {
    t: "סטיק משחק",
    g: "משחק",
    acc: "#e5233d",
    bg: "#e5233d",
    hi: "#ffffff",
    on: "#ffffff",
    make: () => word({ a: { gap: 74 }, i: { parts: joy, width: 300, gap: 62 } }),
    icon: () => joy,
  },
  grow: {
    t: "מתחזק",
    g: "הערכים שלנו",
    bg: "#ff5d4d",
    make: () => {
      let x = 0;
      const out = [];
      [..."brainy"].forEach((l, i) => {
        const w = grow[i];
        out.push([T(G[l](w), x)]);
        if (l === "i") out.push([T(G.dot(w), x)]);
        x += (l === "i" ? w : WID[l]) + (l === "y" ? 0 : GAP[l] + (i < 2 ? -6 : 0));
      });
      return { parts: out, room: x - WY + 92 };
    },
    icon: () => [[D(G.bSolid(64), ell(206, 204, 142, 142))]],
  },
  lens: {
    t: "זכוכית מגדלת",
    g: "הערכים שלנו",
    bg: "#2563ff",
    make: () => word({ b: { parts: [[lensB]] } }),
    icon: () => [[lensB]],
  },
};
const paint = (g, parts, main, acc) => {
  for (const [p, c] of parts) {
    g.fillStyle = c === "acc" ? acc : main;
    g.fill(p);
  }
};
const svg = (parts, box, main, acc, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.map((v) => +v.toFixed(1)).join(" ")}"><title>brainy</title>${bg ? `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${bg}"/>` : ""}${parts.map(([p, c]) => `<path fill="${c === "acc" ? acc : main}" d="${p.toSVGString().replace(/\d+\.\d+/g, (n) => +(+n).toFixed(1))}"/>`).join("")}</svg>\n`;
// the word with the Hebrew line: under the letters, up to the tail of the y; or centred below when the word has no tail
export function lockup(v) {
  const m = v.make(),
    b = bounds(m.parts),
    W = b[2] - b[0];
  if (m.heb) return [...m.parts, ...hebrew(m.heb[2]).paths.map((p) => [T(p, m.heb[0], m.heb[1])])];
  const w = m.room ? m.room - b[0] - 74 : m.full ? m.full - b[0] : W * 0.8,
    h = hebrew(w);
  const y = m.room ? DESC - h.h : (m.under ?? X + 150),
    x = m.room || m.full ? b[0] : b[0] + (W - w) / 2;
  return [...m.parts, ...h.paths.map((p) => [T(p, x, y)])];
}
const out = (n, w, h, f) => {
  const c = createCanvas(w, h),
    g = c.getContext("2d");
  f(g);
  fs.writeFileSync(n, c.toBuffer("image/png"));
};
const place = (g, b, x, y, w, h) => {
  const k = Math.min(w / (b[2] - b[0]), h / (b[3] - b[1]));
  g.translate(x + (w - k * (b[2] - b[0])) / 2, y + (h - k * (b[3] - b[1])) / 2);
  g.scale(k, k);
  g.translate(-b[0], -b[1]);
};
export function draw(LOGOS, dir, names = Object.keys(LOGOS)) {
  fs.mkdirSync(dir, { recursive: true });
  const info = {};
  for (const n of names) {
    const v = LOGOS[n],
      L = lockup(v),
      b = bounds(L),
      I = v.icon(),
      ib = bounds(I),
      on = v.on ?? "#ffffff",
      hi = v.hi ?? on,
      S = 1024,
      kk = Math.min((S * 0.6) / (ib[3] - ib[1]), (S * 0.62) / (ib[2] - ib[0])),
      side = S / kk,
      vb = [(ib[0] + ib[2] - side) / 2, (ib[1] + ib[3] - side) / 2, side, side];
    const k = 1500 / (b[2] - b[0]);
    out(`${dir}/${n}-word.png`, 1500, Math.ceil(k * (b[3] - b[1])) + 2, (g) => {
      place(g, b, 0, 0, 1500, 1 + k * (b[3] - b[1]));
      paint(g, L, INK, v.acc ?? INK);
    });
    out(`${dir}/${n}-icon.png`, S, S, (g) => {
      g.fillStyle = v.bg;
      g.fillRect(0, 0, S, S);
      g.scale(kk, kk);
      g.translate(-vb[0], -vb[1]);
      paint(g, I, on, hi);
    });
    out(`${dir}/${n}-mono.png`, S, S, (g) => {
      g.fillStyle = "#fff";
      g.fillRect(0, 0, S, S);
      g.scale(kk, kk);
      g.translate(-vb[0], -vb[1]);
      paint(g, I, "#000", "#000");
    });
    fs.writeFileSync(`${dir}/${n}.svg`, svg(L, [b[0], b[1], b[2] - b[0], b[3] - b[1]], INK, v.acc ?? INK));
    fs.writeFileSync(`${dir}/${n}-icon.svg`, svg(I, vb, on, hi, v.bg));
    info[n] = { t: v.t, g: v.g };
  }
  fs.writeFileSync(`${dir}/info.json`, JSON.stringify(info));
}
if (process.argv[1].endsWith("twenty.mjs")) draw(LOGOS, "tw");
