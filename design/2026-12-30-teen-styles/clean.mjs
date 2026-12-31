// Eight takes on the clean "brainy": circles, straight lines and one idea each. Drawn here, no font.
import { layer, Path2D, path, save, sheet, stamp } from "./pen.mjs";

const K = +(process.argv[2] ?? 2),
  W = 1200,
  H = 600,
  INK = "#14102b",
  VIO = "#6a22f2",
  CY = "#12c8e8",
  OR = "#ff5a1f",
  PINK = "#ff2f6e";
const C = (cx, cy, r) => `M${cx + r} ${cy} A${r} ${r} 0 1 1 ${cx - r} ${cy} A${r} ${r} 0 1 1 ${cx + r} ${cy}`;
// skeletons on a circle of radius 50 whose top is at 0
const base = {
  b: ["M0 -62 V50 " + C(50, 50, 50), 100],
  r: ["M0 116 V50 A50 50 0 0 1 50 0", 46],
  a: [C(50, 50, 50) + " M100 -16 V116", 100],
  i: ["M0 -16 V116", 0],
  n: ["M0 116 V50 A50 50 0 0 1 100 50 V116", 100],
  y: ["M0 -16 V50 A50 50 0 0 0 100 50 V-16 M100 40 V100 A50 50 0 0 1 50 150 H24", 100],
};
const row = (D, gaps = {}, gap = 52) => {
  let x = 0;
  const o = [];
  for (const c of "brainy") {
    o.push([c, x]);
    x += D[c][1] + (gaps[c] ?? gap);
  }
  return [o, x - (gaps.y ?? gap)];
};
const word = (l, D, w, o = {}) => {
  const [r, tot] = row(D, o.gaps, o.gap),
    k = (o.width ?? 880) / (tot + w);
  l.save();
  l.translate(W / 2, o.y ?? 290);
  l.transform(k, 0, (o.skew ?? 0) * k, k, 0, 0);
  l.translate(-tot / 2, -50 + (o.dy ?? 0));
  l.lineWidth = w;
  l.lineCap = o.cap ?? "butt";
  l.lineJoin = o.join ?? "miter";
  l.strokeStyle = o.ink ?? INK;
  for (const [c, x] of r) {
    l.save();
    l.translate(x, 0);
    if (o.letter) o.letter(l, c, D[c][0]);
    else l.stroke(path(D[c][0]));
    l.restore();
  }
  const at = Object.fromEntries(r);
  o.after?.(l, at, tot);
  l.restore();
};
const G_ = { b: 50, r: 36, a: 60, i: 60, n: 60 };
const V = {
  // 1. The one he liked, balanced: tighter, the triangle sits closer
  1: (g) =>
    word(g, base, 33, {
      gaps: G_,
      gap: 50,
      after: (l, x) => {
        l.fillStyle = VIO;
        l.fill(path(`M${x.i - 25} -34 L${x.i + 25} -34 L${x.i} -78 Z`));
      },
    }),
  // 2. Heavy: same bones, much more weight
  2: (g) =>
    word(
      g,
      { ...base, y: ["M0 -16 V50 A50 50 0 0 0 100 50 V-16 M100 40 V113 A50 50 0 0 1 50 163 H22", 100] },
      46,
      {
        gaps: { b: 60, r: 42, a: 72, i: 72, n: 72 },
        dy: -4,
        after: (l, x) => {
          l.fillStyle = OR;
          l.fill(path(`M${x.i - 29} -34 L${x.i + 29} -34 L${x.i} -84 Z`));
        },
      },
    ),
  // 3. Fine and wide: calm, like a tech brand
  3: (g) =>
    word(g, base, 17, {
      gaps: { b: 56, r: 44, a: 60, i: 60, n: 60 },
      after: (l, x) => {
        l.fillStyle = VIO;
        l.beginPath();
        l.arc(x.i, -44, 13, 0, 7);
        l.fill();
      },
    }),
  // 4. Open: the bowls of b and a don't close, so the letters breathe
  4: (g) => {
    const l = layer(g);
    word(
      l,
      {
        ...base,
        b: ["M0 -62 V116.5 M0 100 H50 A50 50 0 0 0 50 0 H0", 100],
        a: ["M100 -16.5 V116.5 M100 0 H50 A50 50 0 0 0 50 100 H100", 100],
      },
      33,
      {
        gaps: G_,
        after: (q, x) => {
          q.globalCompositeOperation = "destination-out";
          q.fillRect(x.b + 16.5, -20, 11, 40);
          q.fillRect(x.a + 72.5, 80, 11, 40);
          q.globalCompositeOperation = "source-over";
          q.fillStyle = CY;
          q.fill(path(`M${x.i} -84 L${x.i + 26} -58 L${x.i} -32 L${x.i - 26} -58 Z`));
        },
      },
    );
    stamp(g, l);
  },
  // 5. The bowls are full: b and a hold a whole circle, a quarter of it in colour
  5: (g) =>
    word(g, base, 33, {
      gaps: G_,
      gap: 50,
      after: (l, x) => {
        l.fillStyle = OR;
        l.fill(path(`M${x.b + 50} 50 V16.5 A33.5 33.5 0 0 1 ${x.b + 83.5} 50 Z`));
        l.fillStyle = VIO;
        l.fill(path(`M${x.a + 50} 50 H${x.a + 16.5} A33.5 33.5 0 0 0 ${x.a + 83.5} 50 Z`));
        l.fillStyle = INK;
        l.beginPath();
        l.arc(x.i, -48, 18, 0, 7);
        l.fill();
      },
    }),
  // 6. Lean: heavier, and it moves forward
  6: (g) =>
    word(g, base, 40, {
      gaps: { b: 56, r: 40, a: 66, i: 66, n: 66 },
      skew: -0.2,
      after: (q, x) => {
        q.fillStyle = PINK;
        q.fillRect(x.i - 20, -78, 40, 42);
      },
    }),
  // 7. Square turn: the same letters on a rounded square, more digital
  7: (g) => {
    const q = 20,
      B = `M${q} 0 H${100 - q} A${q} ${q} 0 0 1 100 ${q} V${100 - q} A${q} ${q} 0 0 1 ${100 - q} 100 H${q} A${q} ${q} 0 0 1 0 ${100 - q} V${q} A${q} ${q} 0 0 1 ${q} 0 Z`;
    word(
      g,
      {
        b: ["M0 -62 V60 " + B, 100],
        r: [`M0 116 V${q} A${q} ${q} 0 0 1 ${q} 0 H52`, 50],
        a: [
          `M14 0 H${100 - q} A${q} ${q} 0 0 1 100 ${q} V116 M100 50 H${q} A${q} ${q} 0 0 0 0 ${50 + q} V${100 - q} A${q} ${q} 0 0 0 ${q} 100 H100`,
          100,
        ],
        i: ["M0 -16 V116", 0],
        n: [`M0 116 V${q} A${q} ${q} 0 0 1 ${q} 0 H${100 - q} A${q} ${q} 0 0 1 100 ${q} V116`, 100],
        y: [
          `M0 -16 V${100 - q} A${q} ${q} 0 0 0 ${q} 100 H100 M100 -16 V${150 - q} A${q} ${q} 0 0 1 ${100 - q} 150 H20`,
          100,
        ],
      },
      29,
      {
        gaps: { b: 56, r: 38, a: 58, i: 58, n: 58 },
        after: (l, x) => {
          l.fillStyle = CY;
          l.fillRect(x.i - 16, -72, 32, 32);
        },
      },
    );
  },
  // 8. b is a sign by itself: the triangle moves into the b, and i stays bare
  8: (g) =>
    word(g, base, 33, {
      gaps: G_,
      gap: 50,
      after: (l, x) => {
        l.fillStyle = VIO;
        l.fill(path(`M${x.b + 40} 29 L${x.b + 40} 71 L${x.b + 76} 50 Z`));
        l.fillStyle = INK;
        l.fillRect(x.i - 16.5, -66, 33, 30);
      },
    }),
};

export { INK, V };

const one = (n, bg, f, mono) => {
  const g = sheet(W, H, K);
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
  }
  const l = layer(g);
  V[n](l);
  if (mono) {
    l.save();
    l.globalCompositeOperation = "source-in";
    l.fillStyle = mono;
    l.fillRect(0, 0, W, H);
    l.restore();
  }
  stamp(g, l);
  save(g, f);
};
if (process.argv[1].endsWith("clean.mjs"))
  for (const n of Object.keys(V)) {
    one(n, "#ffffff", `clean-${n}.png`);
    one(n, null, `clean-cut-${n}.png`);
    one(n, null, `clean-white-${n}.png`, "#ffffff");
  }
