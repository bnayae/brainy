// brainy: the wordmark's letters as outlines, the Hebrew line that belongs to them, and twenty ideas built on both.
// One rule for all six letters: a single ribbon with one curve and one join, thinner where it joins, and curves that pass the line a little.
import { createRequire } from "node:module";

const { Path2D, PathOp, DOMMatrix, StrokeCap, StrokeJoin } = createRequire(import.meta.url)(
  "@napi-rs/canvas",
);
export const X = 500,
  ASC = -232,
  DESC = 764,
  O = 8,
  Kq = 0.56; // x-height, ascender, descender, overshoot, how full a curve is
export const P = (d) => new Path2D(d);
const cp = (p) => new Path2D(p);
export const U = (...a) =>
  a
    .slice(1)
    .reduce((r, p) => r.op(p, PathOp.Union), cp(a[0]))
    .asWinding();
export const D = (a, ...b) => b.reduce((r, p) => r.op(p, PathOp.Difference), cp(a)).asWinding();
export const And = (a, b) => cp(a).op(b, PathOp.Intersect).asWinding();
export const T = (p, dx = 0, dy = 0, k = 1, rot = 0, cx = 0, cy = 0) => {
  const m = new DOMMatrix().translate(dx, dy).scale(k, k).translate(cx, cy).rotate(rot).translate(-cx, -cy);
  return cp(p).transform(m);
};
export const line = (d, w, round = true) => {
  const p = P(d);
  p.stroke({
    width: w,
    cap: round ? StrokeCap.Round : StrokeCap.Butt,
    join: round ? StrokeJoin.Round : StrokeJoin.Miter,
    miterLimit: 12,
  });
  return p.simplify().asWinding();
};
export const ell = (cx, cy, a, b = a, k = Kq) =>
  P(
    `M${cx - a} ${cy} C${cx - a} ${cy - b * k} ${cx - a * k} ${cy - b} ${cx} ${cy - b} C${cx + a * k} ${cy - b} ${cx + a} ${cy - b * k} ${cx + a} ${cy} C${cx + a} ${cy + b * k} ${cx + a * k} ${cy + b} ${cx} ${cy + b} C${cx - a * k} ${cy + b} ${cx - a} ${cy + b * k} ${cx - a} ${cy} Z`,
  );
export const disc = (x, y, r) => ell(x, y, r, r, 0.5523);
export const rect = (x, y, w, h) => P(`M${x} ${y} H${x + w} V${y + h} H${x} Z`);
export const box = (x, y, w, h, r) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
};
// The shoulder: the bowl leaves the stem on a slightly narrower curve than its own, so the join is thinner. Cut from one curve, so it has no corner.
const shoulder = (w, W) => {
  const c = W / 2,
    m = X / 2,
    q = m + O,
    a = c * (0.8 + 0.17 * Math.min(1, Math.max(0, (118 - w) / 74))),
    A = [c, -O],
    B = [c - a * Kq, -O],
    C = [c - a, m - q * Kq],
    E = [c - a, m],
    mix = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t];
  let lo = 0,
    hi = 1,
    cut;
  for (let i = 0; i < 40; i++) {
    const t = (lo + hi) / 2,
      ab = mix(A, B, t),
      bc = mix(B, C, t),
      ce = mix(C, E, t),
      x = mix(ab, bc, t),
      y = mix(bc, ce, t),
      z = mix(x, y, t);
    cut = [ab, x, z];
    if (z[0] > w) lo = t;
    else hi = t;
  }
  return cut;
};
const bowlOuter = (w, W, top) => {
  const c = W / 2,
    m = X / 2,
    q = m + O,
    [a, b, z] = shoulder(w, W);
  return `M0 ${top} H${w} V${z[1]} C${b} ${a} ${c} ${-O} C${c + c * Kq} ${-O} ${W} ${m - q * Kq} ${W} ${m} C${W} ${m + q * Kq} ${c + c * Kq} ${X + O} ${c} ${X + O} C${c - c * Kq} ${X + O} 0 ${m + q * Kq} 0 ${m} Z`;
};
const flip = (p, W) => cp(p).transform(new DOMMatrix([-1, 0, 0, -1, W, X]));
const H = (w) => w * 0.92; // level strokes look heavier than upright ones, so they are thinner
export const WB = 520,
  WN = 478,
  WY = 486;
export const G = {
  bSolid: (w = 118, W = WB) => P(bowlOuter(w, W, ASC)),
  aSolid: (w = 118, W = WB) => flip(P(bowlOuter(w, W, 0)), W),
  hole: (w = 118, W = WB) => ell(W / 2, X / 2, W / 2 - w, X / 2 + O - H(w)),
  b: (w = 118) => D(G.bSolid(w), G.hole(w)),
  a: (w = 118) => D(G.aSolid(w), G.hole(w)),
  r: (w = 118) => {
    const h = H(w),
      R = 250;
    return P(
      `M0 ${X} V${R} C0 ${R - (R + O) * Kq} ${R - R * Kq} ${-O} ${R} ${-O} H292 V${h - O} H${R} C${R - (R - w) * Kq} ${h - O} ${w} ${R - (R - h + O) * Kq} ${w} ${R} V${X} Z`,
    );
  },
  i: (w = 118) => rect(0, 0, w, X),
  dot: (w = 118, x = w / 2, y) => {
    const r = 24 + w * 0.47;
    return disc(x, y ?? ASC + r - 6, r);
  },
  n: (w = 118, W = WN) => {
    const h = H(w),
      c = W / 2,
      m = c + 4;
    return P(
      `M0 ${X} V${m} C0 ${m - (m + O) * Kq} ${c - c * Kq} ${-O} ${c} ${-O} C${c + c * Kq} ${-O} ${W} ${m - (m + O) * Kq} ${W} ${m} V${X} H${W - w} V${m} C${W - w} ${m - (m - h + O) * Kq} ${c + (c - w) * Kq} ${h - O} ${c} ${h - O} C${c - (c - w) * Kq} ${h - O} ${w} ${m - (m - h + O) * Kq} ${w} ${m} V${X} Z`,
    );
  },
  y: (w = 118, W = WY, tail = 92) => {
    const h = H(w),
      c = W / 2,
      m = X - c - 4,
      [p1, p2, z] = shoulder(w, W),
      t = X + O - m,
      e = DESC,
      cx = c + 6;
    return P(
      `M0 0 H${w} V${m} C${w} ${m + (t - h) * Kq} ${c - (c - w) * Kq} ${X + O - h} ${c} ${X + O - h} C${c + (c - w) * Kq} ${X + O - h} ${W - w} ${m + (t - h) * Kq} ${W - w} ${m} V0 H${W} V${e - 236} C${W} ${e - 236 + 236 * Kq} ${cx + (W - cx) * Kq} ${e} ${cx} ${e} H${tail} V${e - h} H${cx} C${cx + (W - w - cx) * Kq} ${e - h} ${W - w} ${e - 236 + (236 - h) * Kq} ${W - w} ${e - 236} V${X - z[1]} C${W - p2[0]} ${X - p2[1]} ${W - p1[0]} ${X - p1[1]} ${c} ${X + O} C${c - c * Kq} ${X + O} 0 ${m + t * Kq} 0 ${m} Z`,
    );
  },
};
export const WID = { b: WB, r: 292, a: WB, i: 118, n: WN, y: WY };
// gaps set by eye: open against round is the tightest, two stems are the widest
export const GAP = { b: 56, r: 20, a: 98, i: 94, n: 88 };

// ---- the Hebrew line: the same ribbon. In Hebrew the level strokes carry the weight.
const t = 100,
  s = 90,
  R = 205,
  k = 0.56;
const roof = (W, x0, bottom, r = R) =>
  `M${x0} 0 H${W - r} C${W - r + r * k} 0 ${W} ${r - r * k} ${W} ${r} V${bottom} H${W - s} V${r} C${W - s} ${r - (r - t) * k} ${W - r + (r - s) * k} ${t} ${W - r} ${t} H${x0} Z`;
const HE = {
  ה: [400, () => U(P(roof(400, 0, X)), rect(22, 206, s, X - 206))],
  ק: [
    398,
    () =>
      U(
        P(
          `M0 0 H193 C308 0 398 90 398 196 C398 262 372 312 344 366 L274 ${X} H170 L262 326 C288 276 306 240 306 200 C306 146 262 ${t} 193 ${t} H0 Z`,
        ),
        rect(18, 206, s, X - 206 + 150),
      ),
  ],
  ו: [166, () => P(roof(166, 0, X, 150))],
  י: [166, () => P(roof(166, 0, 262, 150))],
  ם: [
    424,
    () =>
      D(
        P(`M0 0 H${424 - R} C${424 - R + R * k} 0 424 ${R - R * k} 424 ${R} V${X} H0 Z`),
        P(
          `M${s} ${t} H${424 - R} C${424 - R + (R - s) * k} ${t} ${424 - s} ${R - (R - t) * k} ${424 - s} ${R} V${X - t} H${s} Z`,
        ),
      ),
  ],
  מ: [
    452,
    () =>
      U(
        P(
          `M118 58 C160 18 206 ${-O} 262 ${-O} C370 ${-O} 452 76 452 190 V${X} H214 V${X - t} H${452 - s} V194 C${452 - s} 130 322 ${t - O} 258 ${t - O} C214 ${t - O} 184 116 170 156 L92 ${X} H0 L84 158 L6 0 H104 L128 60 Z`,
        ),
      ),
  ],
  ש: [
    560,
    () =>
      U(
        P(
          `M0 0 H${s} V${X - R} C${s} ${X - R + (R - t) * k} ${R - (R - s) * k} ${X - t} ${R} ${X - t} H${560 - R} C${560 - R + (R - s) * k} ${X - t} ${560 - s} ${X - R + (R - t) * k} ${560 - s} ${X - R} V0 H560 V${X - R} C560 ${X - R + R * k} ${560 - R + R * k} ${X} ${560 - R} ${X} H${R} C${R - R * k} ${X} 0 ${X - R + R * k} 0 ${X - R} Z`,
        ),
        P(
          `M${280 - s / 2} 0 H${280 + s / 2} V150 C${280 + s / 2} 240 236 296 150 316 L${s - 8} 330 V238 C160 224 ${280 - s / 2} 204 ${280 - s / 2} 146 Z`,
        ),
      ),
  ],
  ל: [
    372,
    () =>
      P(
        `M0 -176 H${s} V0 H170 C290 0 372 84 372 190 C372 254 348 306 318 362 L244 ${X} H140 L238 322 C264 274 280 238 280 196 C280 142 236 ${t} 170 ${t} H0 Z`,
      ),
  ],
  ך: [376, () => P(roof(376, 0, X + 150))],
  ד: [404, () => U(rect(0, 0, 404, t), rect(404 - 46 - s, 0, s, X))],
  ב: [424, () => U(P(roof(424 - 56, 8, X)), rect(0, X - t, 424, t))],
  כ: [
    376,
    () =>
      P(
        `M4 0 H171 C300 0 376 104 376 ${X / 2} C376 396 300 ${X} 171 ${X} H4 V${X - t} H168 C240 ${X - t} 284 336 284 ${X / 2} C284 164 240 ${t} 168 ${t} H4 Z`,
      ),
  ],
  ף: [
    412,
    () =>
      U(
        P(roof(412, 118, X + 150)),
        P(
          `M118 0 V${t} C100 ${t} ${s} 112 ${s} 134 V176 C${s} 200 104 206 122 206 H214 V${206 + 86} H112 C44 292 0 250 0 184 V126 C0 48 46 0 118 0 Z`,
        ),
      ),
  ],
};
export const LINE = "המקום שלך ללמוד בכיף";
// right to left; the space after a letter depends on how open its left side is
export function hebrew(width) {
  const out = [];
  let x = 0;
  const after = { ך: 60, ף: 74, ד: 46, ו: 74, י: 74, ל: 58, ק: 64, ב: 58, כ: 56, ה: 80, ם: 88, מ: 70, ש: 84 };
  for (const c of LINE) {
    if (c === " ") {
      x -= 200;
      continue;
    }
    const [W, f] = HE[c];
    out.push(T(f(), x - W));
    x -= W + after[c] + 34;
  }
  x += after["ף"] + 34;
  const z = width / -x;
  return { paths: out.map((p) => T(p, width, 0, z)), h: X * z, k: z };
}
