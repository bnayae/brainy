import {
  bend,
  clear,
  dice,
  GREEN,
  type Hue,
  INK,
  leaf,
  lit,
  mix,
  type Pen,
  type Spot,
  sheet,
  through,
  trace,
  tube,
} from "./brush";

const { PI } = Math;
export interface LeafyLook {
  tall?: number;
  pairs?: number;
  /** How large its leaves are, and how thin its stem. */
  large?: number;
  thin?: number;
  hue?: Hue;
  /** It hangs, from 0 to 1. */
  hang?: number;
  seed?: number;
  lit?: number;
}
/** A plant with pairs of leaves, which comes out of the lower edge of its sheet. */
export function leafy(w: number, h: number, o: LeafyLook = {}) {
  const { tall = 0.9, pairs = 6, large = 1, thin = 1, hue = GREEN, hang = 0, seed = 2, lit: light = 1 } = o;
  const [canvas, c] = sheet(w, h);
  const long = h * 0.86 * tall;
  const n = 40;
  const line = Math.max(1, w * 0.006);
  const stem: Spot[] = [];
  let [x, y] = [w / 2, h];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = 0.1 * Math.sin(t * 5 + seed) * (1 - hang) + hang * 2.7 * t * t;
    stem.push([x, y]);
    x += (Math.sin(a) * long) / n;
    y -= (Math.cos(a) * long) / n;
  }
  const at = (t: number) => {
    const i = Math.min(n - 1, Math.round(t * n));
    const [a, b] = [stem[i] as Spot, stem[i + 1] as Spot];
    return [...a, Math.atan2(b[1] - a[1], b[0] - a[0])] as const;
  };
  const back: Hue = [mix(hue[0], "#0c1f2c", 0.3), mix(hue[1], hue[0], 0.35), mix(hue[2], hue[1], 0.3)];
  for (const behind of [1, 0]) {
    if (!behind) tube(c, stem, (t) => w * 0.019 * thin * (1.15 - 0.5 * t), hue, { line, seed });
    for (let i = 0; i < pairs; i++) {
      if (i % 2 !== behind) continue;
      const t = 0.17 + (0.74 * i) / Math.max(1, pairs - 0.3);
      const [a, b, way] = at(t);
      for (const s of [-1, 1]) {
        const rises = way + s * (1.12 - 0.25 * t + 0.14 * (i % 2));
        const falls = PI / 2 - s * 0.32;
        leaf(c, a, b, rises + (falls - rises) * hang * 0.85, w * 0.4 * large * (1 - 0.42 * t), {
          hue: behind ? back : hue,
          seed: seed + i * 2 + (s > 0 ? 1 : 0),
          lit: light,
          line,
          wide: 0.44,
          curve: 0.16 + hang * 0.1,
        });
      }
    }
  }
  const [a, b, way] = at(0.985);
  for (const s of [-0.5, 0.5, 0])
    leaf(c, a, b, way + s, w * (s ? 0.15 : 0.19) * large, {
      hue: [hue[0], mix(hue[1], hue[2], 0.35), hue[2]],
      seed: seed + 50,
      lit: light,
      line: line * 0.9,
      wide: 0.46,
      veins: 3,
    });
  lit(c, w, h, light);
  return canvas;
}

const SKIN: Hue = ["#173f38", "#35774a", "#9cc35c"];
/** One arm of a cactus, or its body: round at its end, with ribs, and thorns on them. */
function arm(c: Pen, p: readonly Spot[], r: number, ribs: number, seed: number, line: number) {
  const ends = (t: number, from: number) =>
    t > from ? Math.sqrt(Math.max(0, 1 - ((t - from) / (1 - from)) ** 2)) : 1;
  tube(c, p, (t) => r * Math.min(1, ends(t, 0.9) + 0.02), SKIN, { line, seed, grain: 2.2, round: false });
  const n = p.length - 1;
  /** A line along it, so far around its side. */
  const rib = (turn: number) => {
    const off = Math.sin(turn);
    return p.map(([x, y], i): Spot => {
      const [a, b] = [p[Math.max(0, i - 1)] as Spot, p[Math.min(n, i + 1)] as Spot];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const k = r * off * ends(i / n, 0.86) * 0.97;
      return [x + ((b[1] - a[1]) / long) * k, y - ((b[0] - a[0]) / long) * k];
    });
  };
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < ribs; i++) {
    const turn = -PI / 2 + (PI * (i + 0.5)) / ribs;
    c.strokeStyle = clear("#0f2e2c", 0.55);
    c.lineWidth = r * 0.16 * Math.cos(turn) + 1;
    trace(c, rib(turn));
    c.stroke();
    c.strokeStyle = clear("#cfe48a", Math.sin(turn) < 0.2 ? 0.42 : 0.16);
    c.lineWidth = r * 0.05 + 0.5;
    trace(
      c,
      rib(turn).map(([x, y]): Spot => [x + r * 0.13 * Math.cos(turn), y]),
    );
    c.stroke();
    if (i === ribs - 1) continue;
    const rnd = dice(seed * 9 + i);
    const edge = rib(-PI / 2 + (PI * (i + 1)) / ribs);
    for (let j = 3 + (i % 2) * 2; j < n - 1; j += 4) {
      const [x, y] = edge[j] as Spot;
      thorns(c, x, y, r * 0.24, line, rnd);
    }
  }
  c.restore();
}
/** Some thorns that come out of one point. */
export function thorns(c: Pen, x: number, y: number, long: number, line: number, rnd: () => number) {
  for (let m = 0; m < 5; m++) {
    const a = (m * PI * 2) / 5 + rnd();
    const l = long * (0.7 + 0.42 * rnd());
    for (const [off, color, wide] of [
      [1, clear("#0e211f", 0.6), 0.9],
      [0, clear("#fff3cf", 0.95), 0.6],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = line * wide;
      c.beginPath();
      c.moveTo(x + off, y + off);
      c.lineTo(x + Math.cos(a) * l + off, y + Math.sin(a) * l + off);
      c.stroke();
    }
  }
  c.fillStyle = "#e9cf98";
  c.beginPath();
  c.arc(x, y, line * 1.1, 0, 7);
  c.fill();
}
export function cactus(w: number, h: number) {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(1, w * 0.006);
  const way = (...p: Spot[]) =>
    through(
      p.map(([x, y]): Spot => [x * w, y * h]),
      10,
    );
  arm(c, way([0.47, 0.62], [0.3, 0.6], [0.22, 0.5], [0.215, 0.36]), w * 0.075, 4, 3, line);
  arm(c, way([0.53, 0.74], [0.7, 0.73], [0.785, 0.63], [0.79, 0.5]), w * 0.068, 4, 5, line);
  arm(c, way([0.5, 1.02], [0.505, 0.75], [0.497, 0.45], [0.5, 0.16]), w * 0.135, 7, 7, line);
  const [x, y] = [w * 0.5, h * 0.155];
  for (const [long, many, hue] of [
    [w * 0.1, 9, ["#9c2456", "#e0568c", "#ffb6cd"]],
    [w * 0.066, 7, ["#b53668", "#f283ab", "#ffd7e2"]],
  ] as const)
    for (let i = 0; i < many; i++)
      leaf(c, x, y, -PI + (PI * (i + 0.5)) / many, long * (1.1 + 0.12 * Math.sin(i * 2)), {
        hue,
        seed: i + 60,
        wide: 0.6,
        veins: 2,
        line: line * 0.8,
        curve: 0.05,
      });
  c.fillStyle = "#ffd75e";
  for (let i = 0; i < 9; i++) {
    c.beginPath();
    c.arc(x + (i - 4) * w * 0.008, y - w * 0.025 - (i % 3) * w * 0.008, w * 0.007, 0, 7);
    c.fill();
  }
  lit(c, w, h);
  return canvas;
}
/** Papyrus: thin stems, and on each of them a head of many threads. */
export function papyrus(w: number, h: number) {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(1, w * 0.005);
  const rnd = dice(9);
  const stems = [
    [-0.95, 0.74],
    [0.9, 0.7],
    [-0.55, 0.88],
    [0.6, 0.86],
    [-0.18, 0.99],
    [0.22, 0.93],
    [0, 0.8],
  ] as const;
  stems.forEach(([s, t], i) => {
    const [x, y]: Spot = [w / 2 + s * w * 0.34, h - h * 0.8 * t];
    const hue: Hue = i < 2 ? ["#16392f", "#2f6a3c", "#6fa04a"] : ["#1d4a34", "#4c8c42", "#b5cf62"];
    const p = bend(
      [w / 2 + s * w * 0.05, h],
      [w / 2 + s * w * 0.06, h * 0.7],
      [w / 2 + s * w * 0.2, h - h * 0.6 * t],
      [x, y],
      26,
    );
    tube(c, p, (u) => w * 0.0135 * (1.1 - 0.35 * u), hue, { line, seed: i + 3 });
    const r = w * (0.2 - 0.02 * (i % 3));
    const threads = Array.from({ length: 58 }, (_, j) => ({
      way: -PI / 2 + ((j / 57) * 2 - 1) * 2.05 + (rnd() - 0.5) * 0.12,
      long: r * (0.72 + 0.36 * rnd()),
      near: rnd(),
    })).sort((a, b) => a.near - b.near);
    c.lineCap = "round";
    for (const over of [false, true])
      for (const { way, long, near } of threads) {
        const end: Spot = [
          x + Math.cos(way) * long,
          y + Math.sin(way) * long * 0.9 + ((long * long) / r) * 0.32,
        ];
        c.strokeStyle = over
          ? ([hue[0], hue[1], mix(hue[1], hue[2], 0.6), hue[2]][Math.floor(near * 4)] as string)
          : clear(INK, 0.8);
        c.lineWidth = w * 0.0062 + (over ? 0 : line * 1.3);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(way) * long * 0.6, y + Math.sin(way) * long * 0.8, ...end);
        c.stroke();
        if (!over || near < 0.55) continue;
        c.fillStyle = clear("#c9b56a", 0.9);
        c.beginPath();
        c.arc(...end, w * 0.006, 0, 7);
        c.fill();
      }
    for (const a of [-2.6, -0.55, -1.9, -1.2])
      leaf(c, x, y, a, r * 0.42, { hue, seed: i * 5 + 2, wide: 0.2, veins: 0, line: line * 0.8 });
  });
  lit(c, w, h);
  return canvas;
}
/** A fern: long leaves that bend out to all sides, each of them cut into many small ones. */
export function fern(w: number, h: number) {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(0.8, w * 0.003);
  // What is behind is darker, and is painted first.
  const fronds = [
    [-0.5, 0.74, 0.55],
    [0.52, 0.72, 0.55],
    [-0.16, 0.95, 0.6],
    [0.2, 0.93, 0.6],
    [-0.82, 0.6, 0.78],
    [0.84, 0.58, 0.78],
    [-0.36, 0.84, 0.86],
    [0.4, 0.82, 0.86],
    [-1, 0.34, 1],
    [1, 0.33, 1],
    [-0.66, 0.5, 1],
    [0.64, 0.52, 1],
    [0.02, 0.74, 1],
  ] as const;
  fronds.forEach(([s, t, near], f) => {
    const hue: Hue = [
      mix("#14372c", "#235a31", near),
      mix("#2a5f3a", "#5b9a3e", near),
      mix("#568a48", "#c3da6a", near),
    ];
    const end: Spot = [w / 2 + s * w * 0.47, h - h * 0.9 * t + Math.abs(s) * h * 0.1];
    const p = bend(
      [w / 2 + s * w * 0.03, h],
      [w / 2 + s * w * 0.1, h - h * 0.62 * t],
      [w / 2 + s * w * 0.3, h - h * 1.02 * t],
      end,
      34,
    );
    const long = w * 0.115 * (0.8 + 0.35 * t);
    for (let i = 3; i < p.length - 1; i++) {
      const u = i / (p.length - 1);
      const [a, b] = [p[i - 1] as Spot, p[i + 1] as Spot];
      const way = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const l = long * Math.sin(PI * Math.min(1, 0.16 + u * 0.86)) ** 0.8;
      for (const side of [-1, 1])
        leaflet(
          c,
          p[i] as Spot,
          way + side * (1.18 - 0.35 * u),
          Math.max(w * 0.012, l),
          hue,
          line,
          i + f * 7,
        );
    }
    tube(c, p, (u) => w * 0.0048 * (1.2 - 0.8 * u), [hue[0], "#6d7f3a", "#c8c878"], {
      line: line * 0.8,
      seed: f,
    });
  });
  lit(c, w, h);
  return canvas;
}
/** One small part of a leaf of a fern, which is too small for all that a whole leaf has. */
function leaflet(c: Pen, [x, y]: Spot, way: number, long: number, hue: Hue, line: number, seed: number) {
  c.save();
  c.translate(x, y);
  c.rotate(way + 0.12 * Math.sin(seed));
  const wide = long * 0.17;
  const shape = (k: number) => {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(long * 0.2, -wide * k, long * 0.7, -wide * k, long, 0);
    c.bezierCurveTo(long * 0.7, wide * k, long * 0.2, wide * k, 0, 0);
  };
  c.lineWidth = line * 1.5;
  c.strokeStyle = clear(INK, 0.75);
  shape(1);
  c.stroke();
  const g = c.createLinearGradient(0, 0, long, 0);
  g.addColorStop(0, hue[0]);
  g.addColorStop(0.45, hue[1]);
  g.addColorStop(1, hue[2]);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = clear(hue[0], 0.7);
  c.lineWidth = line * 0.7;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(long * 0.9, 0);
  c.stroke();
  c.restore();
}
