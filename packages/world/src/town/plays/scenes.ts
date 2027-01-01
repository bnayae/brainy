import { INK, KIND, type Letter } from "./garden";
import { FITS } from "./lab";
import { sign } from "./paint";

type Draw = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];
export const ROUND = Math.PI * 2;
/** The same numbers each time, so that a picture is always the same one. */
export function dice(seed: number) {
  let now = seed;
  return () => {
    now = (now * 16807) % 2147483647;
    return now / 2147483647;
  };
}
/** One colour on its way to another. */
export function mix(a: string, b: string, k: number): string {
  const at = (hex: string, i: number) => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(at(a, i) + (at(b, i) - at(a, i)) * k)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
/** What lies behind a picture on the glass, and the little things that swim in it. */
export function water(c: Draw, m: number, [near, own, far]: readonly [string, string, string]) {
  const g = c.createRadialGradient(m * 0.9, m * 0.75, 0, m, m, m);
  g.addColorStop(0, near);
  g.addColorStop(0.6, own);
  g.addColorStop(1, far);
  c.fillStyle = g;
  c.fillRect(0, 0, 2 * m, 2 * m);
  const any = dice(9);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `rgba(150,240,230,${0.08 + any() * 0.2})`;
    c.beginPath();
    c.arc(any() * 2 * m, any() * 2 * m, 1 + any() * 3.5, 0, ROUND);
    c.fill();
  }
}

/** Cells lie side by side, and in the large one there is a nucleus that one can go into. */
function cells(c: Draw, m: number) {
  water(c, m, ["#1c5c6e", "#0c2c3e", "#071a2a"]);
  const any = dice(77);
  const cell = (x: number, y: number, r: number, large = false) => {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
    g.addColorStop(0, "#c8f7e4");
    g.addColorStop(0.7, "#6fc9b0");
    g.addColorStop(1, "#2f8478");
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * ROUND;
      const q = r * (1 + 0.03 * Math.sin(a * 5 + x) + 0.02 * Math.sin(a * 3));
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
    c.fill();
    for (const [w, hue] of [
      [m * 0.014, "#dffdf0"],
      [m * 0.005, "#15433f"],
    ] as const) {
      c.lineWidth = w;
      c.strokeStyle = hue;
      c.stroke();
    }
    // What gives the cell its strength.
    for (let i = 0; i < (large ? 12 : 5); i++) {
      const a = any() * ROUND;
      const far = r * (0.62 + any() * 0.22);
      c.save();
      c.translate(x + Math.cos(a) * far, y + Math.sin(a) * far);
      c.rotate(any() * 3);
      c.fillStyle = "#ef9a62";
      c.strokeStyle = "#7c3a1e";
      c.lineWidth = m * 0.005;
      c.beginPath();
      c.ellipse(0, 0, r * 0.085, r * 0.045, 0, 0, ROUND);
      c.fill();
      c.stroke();
      c.restore();
    }
    const n = r * 0.42;
    const h = c.createRadialGradient(x - n * 0.3, y - n * 0.3, 0, x, y, n);
    h.addColorStop(0, "#f0c6ff");
    h.addColorStop(0.7, "#a865cf");
    h.addColorStop(1, "#5b2d86");
    c.fillStyle = h;
    c.beginPath();
    c.arc(x, y, n, 0, ROUND);
    c.fill();
    c.lineWidth = m * 0.007;
    c.strokeStyle = "#2e1450";
    c.stroke();
    if (!large) return;
    // The DNA lies in it like thread.
    c.save();
    c.beginPath();
    c.arc(x, y, n * 0.94, 0, ROUND);
    c.clip();
    c.strokeStyle = "rgba(74,26,120,.75)";
    c.lineWidth = m * 0.008;
    for (let i = 0; i < 9; i++) {
      let [a, b] = [x + (any() - 0.5) * n * 1.5, y + (any() - 0.5) * n * 1.5];
      c.beginPath();
      c.moveTo(a, b);
      for (let j = 0; j < 5; j++) {
        const [d, e] = [a + (any() - 0.5) * n * 0.9, b + (any() - 0.5) * n * 0.9];
        c.quadraticCurveTo(a + (any() - 0.5) * n * 0.6, b + (any() - 0.5) * n * 0.6, d, e);
        [a, b] = [d, e];
      }
      c.stroke();
    }
    c.restore();
  };
  cell(m * 0.42, m * 0.5, m * 0.27);
  cell(m * 1.66, m * 0.62, m * 0.25);
  cell(m * 1.62, m * 1.62, m * 0.24);
  cell(m * 0.36, m * 1.55, m * 0.25);
  cell(m, m, m * 0.56, true);
  c.save();
  c.shadowColor = "#fff6c8";
  c.shadowBlur = m * 0.06;
  c.lineWidth = m * 0.014;
  c.strokeStyle = "#fff8dc";
  c.beginPath();
  c.arc(m, m, m * 0.29, 0, ROUND);
  c.stroke();
  c.restore();
}

interface Look {
  turn?: number;
  hue: string;
  /** Where its two arms are held together, from above. */
  waist: number;
  bands: number;
  seed: number;
}
/** A chromosome as one sees it before a cell divides: two arms that are held together, with their bands. */
export function chromosome(
  c: Draw,
  x: number,
  y: number,
  h: number,
  { turn = 0, hue, waist, bands, seed }: Look,
) {
  const w = Math.max(h * 0.15, 4.5);
  const held = (waist - 0.5) * h;
  const arm = (side: number) => {
    c.beginPath();
    c.moveTo(side * w * 1.25, -h / 2);
    c.quadraticCurveTo(side * w * 0.55, (held - h / 2) / 2, side * w * 0.5, held);
    c.quadraticCurveTo(side * w * 0.55, (held + h / 2) / 2, side * w * 1.35, h / 2);
  };
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.lineCap = "round";
  for (const [wide, paint] of [
    [w * 1.06 + h * 0.03 + 1.6, "#140d28"],
    [w * 1.06, hue],
  ] as const)
    for (const side of [-1, 1]) {
      arm(side);
      c.lineWidth = wide;
      c.strokeStyle = paint;
      c.stroke();
    }
  const any = dice(seed * 101 + 7);
  const at = Array.from({ length: bands }, (_, i) => 0.08 + (0.84 * (i + any() * 0.6)) / bands);
  for (const side of [-1, 1]) {
    c.fillStyle = mix(hue, "#1a0f34", 0.55);
    for (const t of at) {
      const b = (t - 0.5) * h;
      if (Math.abs(b - held) < h * 0.06) continue;
      const up = b < held;
      const u = up ? (b + h / 2) / (held + h / 2) : (b - held) / (h / 2 - held);
      const [p, q] = up ? [1.25, 0.5] : [0.5, 1.35];
      const out = side * w * ((1 - u) ** 2 * p + 2 * u * (1 - u) * 0.55 + u * u * q);
      c.beginPath();
      c.ellipse(out, b, w * 0.5, h * 0.022 + 0.6, 0, 0, ROUND);
      c.fill();
    }
    c.save();
    c.translate(-w * 0.2, 0);
    arm(side);
    c.lineWidth = w * 0.18;
    c.strokeStyle = mix(hue, "#ffffff", 0.45);
    c.globalAlpha = 0.6;
    c.stroke();
    c.restore();
  }
  c.restore();
}
/** How long each is next to the longest one, by the number of its letters. The last one is the X. */
const LONG = [
  1, 0.97, 0.8, 0.76, 0.73, 0.69, 0.64, 0.58, 0.56, 0.54, 0.54, 0.54, 0.46, 0.43, 0.41, 0.36, 0.33, 0.32,
  0.24, 0.26, 0.19, 0.2, 0.63,
];
/** Those whose arms are held together near their end. */
const HIGH = [13, 14, 15, 21, 22];
export const GOLD = "#ffc14d";
const HUES = ["#b98be0", "#7fb2e8", "#7fd0b4", "#e08bb4"] as const;
/** Where a chromosome lies on the glass, from its middle, when its half is one. */
export function chromosomeAt(n: number): Point {
  const i = n - 1;
  const row = i < 5 ? 0 : Math.floor((i - 5) / 6) + 1;
  const k = row ? (i - 5) % 6 : i;
  return [row ? (k - 2.5) * (row === 3 ? 0.25 : 0.29) : (k - 2) * 0.3, -0.6 + row * 0.4];
}
/** All 23 pairs, and a number under those that one can choose. */
const pairs = (chosen: readonly number[]) => (c: Draw, m: number) => {
  water(c, m, ["#4a3a78", "#2a2050", "#150f30"]);
  LONG.forEach((long, i) => {
    const n = i + 1;
    const [x, y] = chromosomeAt(n);
    const look: Look = {
      hue: chosen.includes(n) ? GOLD : (HUES[i % 4] ?? GOLD),
      waist: HIGH.includes(n) ? 0.22 : 0.42,
      bands: 3 + Math.round(long * 5),
      seed: n + 1,
    };
    for (const side of [-1, 1]) chromosome(c, m + (x + side * 0.052) * m, m + y * m, long * m * 0.29, look);
  });
  for (const n of chosen) {
    const [x, y] = chromosomeAt(n);
    words(c, `${n}`, m + x * m, m + (y + 0.215) * m, m * 0.135, "#ffe4a0");
  }
};
export function words(c: Draw, text: string, x: number, y: number, size: number, hue: string) {
  c.save();
  c.font = `800 ${size}px ${sign.font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = hue;
  c.shadowColor = "rgba(6,12,24,.9)";
  for (const k of [0.4, 0.2, 0.1]) {
    c.shadowBlur = size * k;
    c.fillText(text, x, y);
  }
  c.restore();
}

/** A line that goes softly through some points. */
function through(all: readonly Point[], t: number): Point {
  const f = t * (all.length - 1);
  const i = Math.min(all.length - 2, Math.floor(f));
  const u = f - i;
  const p = [i - 1, i, i + 1, i + 2].map((k) => all[Math.min(all.length - 1, Math.max(0, k))] ?? [0, 0]);
  const one = (a: 0 | 1) => {
    const [p0 = 0, p1 = 0, p2 = 0, p3 = 0] = p.map((q) => q[a]);
    return (
      0.5 *
      (2 * p1 +
        (p2 - p0) * u +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
        (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    );
  };
  return [one(0), one(1)];
}
const STEPS = "ATGCCGTAGCATTACG";
/** The double coil along a line: how far its strands are from it, how often it turns, and how thick a strand is. */
function coil(
  c: Draw,
  along: readonly Point[],
  out: (t: number) => number,
  { turns, thick, steps }: { turns: number; thick: number; steps: number },
) {
  const MANY = 220;
  const all = Array.from({ length: MANY + 1 }, (_, i) => {
    const t = i / MANY;
    const [x, y] = through(along, t);
    const [a, b] = through(along, Math.min(1, t + 0.004));
    const [d, e] = through(along, Math.max(0, t - 0.004));
    const long = Math.hypot(a - d, b - e) || 1;
    const size = out(t);
    return [0, Math.PI].map((half) => {
      const turn = t * turns * ROUND + half;
      const k = (size * Math.cos(turn)) / long;
      return { x: x - (b - e) * k, y: y + (a - d) * k, front: Math.sin(turn), w: (thick * size) / out(1) };
    });
  });
  const strands = (front: boolean) => {
    for (const k of [0, 1])
      for (const ink of [true, false])
        for (let i = 1; i <= MANY; i++) {
          const [a, b] = [all[i - 1]?.[k], all[i]?.[k]];
          if (!a || !b || a.front + b.front > 0 !== front) continue;
          const line = (w: number, hue: string) => {
            c.lineCap = "round";
            c.lineWidth = w;
            c.strokeStyle = hue;
            c.beginPath();
            c.moveTo(a.x, a.y);
            c.lineTo(b.x, b.y);
            c.stroke();
          };
          if (ink) line(a.w * 1.35, "#0f1a2c");
          else {
            line(a.w, front ? "#bcd3f2" : "#6c87b4");
            if (front) line(a.w * 0.3, "#f2f8ff");
          }
        }
  };
  strands(false);
  const many = Math.round(turns * steps * 2);
  for (let i = 1; i < many; i++) {
    const [a, b] = all[Math.round((i / many) * MANY)] ?? [];
    if (!a || !b) continue;
    const letter = STEPS[i % STEPS.length] as Letter;
    for (const [p, l] of [
      [a, letter],
      [b, FITS[letter]],
    ] as const)
      for (const [w, hue] of [
        [a.w * 0.95, INK],
        [a.w * 0.7, KIND[l][1]],
      ] as const) {
        c.lineCap = "butt";
        c.lineWidth = w;
        c.strokeStyle = hue;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo((a.x + b.x) / 2, (a.y + b.y) / 2);
        c.stroke();
      }
  }
  strands(true);
}

/** A chromosome that opens: thread wound on thread, then the balls that the coil goes round, then the coil itself. */
function opened(c: Draw, m: number) {
  water(c, m, ["#3a4a7c", "#1d2850", "#0e1430"]);
  const at = (x: number, y: number): Point => [m + x * m, m + y * m];
  chromosome(c, ...at(-0.46, -0.3), m * 0.88, { hue: GOLD, waist: 0.24, bands: 8, turn: -0.16, seed: 16 });
  const wound = Array.from({ length: 91 }, (_, i) => {
    const t = i / 90;
    const a = t * ROUND * 5.5;
    return at(
      -0.33 + t * 0.62 + Math.cos(a) * 0.055 * (1 + t),
      0.1 + Math.sin(t * Math.PI * 0.9) * 0.1 + Math.sin(a) * 0.085 * (1 + t * 0.5),
    );
  });
  const line = (all: readonly Point[], w: number, hue: string) => {
    c.lineJoin = c.lineCap = "round";
    c.lineWidth = w * m;
    c.strokeStyle = hue;
    c.beginPath();
    for (const p of all) c.lineTo(...p);
    c.stroke();
  };
  line(wound, 0.036, "#2a1a08");
  line(wound, 0.024, GOLD);
  line(wound, 0.008, "#ffecb8");
  const balls = [at(0.34, 0.16), at(0.5, 0.02), at(0.62, -0.17), at(0.57, -0.38)];
  const thread = [...wound.slice(-1), ...balls];
  line(thread, 0.024, "#0f1a2c");
  line(thread, 0.013, "#bcd3f2");
  for (const [x, y] of balls) {
    const r = m * 0.082;
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
    g.addColorStop(0, "#ffe0ee");
    g.addColorStop(0.6, "#e78ab4");
    g.addColorStop(1, "#8c3f68");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, ROUND);
    c.fill();
    c.lineWidth = m * 0.007;
    c.strokeStyle = "#2a1020";
    c.stroke();
    c.lineWidth = m * 0.013;
    c.strokeStyle = "#dcebff";
    for (const q of [-0.3, 0.25]) {
      c.beginPath();
      c.ellipse(x, y + q * r, r * 1.12, r * 0.34, -0.25, 0.1, Math.PI - 0.1);
      c.stroke();
    }
  }
  coil(
    c,
    [at(0.6, -0.36), at(0.8, -0.02), at(0.62, 0.36), at(0.1, 0.56), at(-0.62, 0.56)],
    (t) => m * (0.03 + 0.115 * Math.min(1, t * 1.6)),
    { turns: 4.2, thick: m * 0.034, steps: 4 },
  );
}
/** So near that one sees the coil alone. Below it there is room for words. */
function near(c: Draw, m: number) {
  water(c, m, ["#2a5a78", "#163450", "#0a1a30"]);
  const at = (x: number, y: number): Point => [m + x * m, m + y * m];
  coil(c, [at(-1.1, 0.06), at(-0.4, -0.14), at(0.3, -0.36), at(1.1, -0.6)], () => m * 0.27, {
    turns: 2.3,
    thick: m * 0.058,
    steps: 5,
  });
}

/** What is seen on the glass, from far to near. */
export type Depth = "cell" | "pairs" | "opened" | "letters";
export const DEPTHS: readonly Depth[] = ["cell", "pairs", "opened", "letters"];
/** `c` is as wide as it is high, and the middle of the glass is its middle. */
export function paintDepth(c: Draw, size: number, depth: Depth, chosen: readonly number[]) {
  const draw = { cell: cells, pairs: pairs(chosen), opened, letters: near }[depth];
  c.save();
  draw(c, size / 2);
  c.restore();
}
