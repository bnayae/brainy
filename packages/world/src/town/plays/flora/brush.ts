// Plants and pots painted as the garden is: thin ink, brush over brush, the light of a lamp above and the night below.

export type Pen = CanvasRenderingContext2D;
export type Spot = readonly [x: number, y: number];
/** Its shade, its own colour, and where the light falls. */
export type Hue = readonly [dark: string, own: string, light: string];
export const INK = "#15211f";
export const GREEN: Hue = ["#1d4634", "#3f8040", "#a3c552"];
export const PALE: Hue = ["#8a8248", "#c9c277", "#f2ecb0"];
export const SICK: Hue = ["#5d4a24", "#a8903e", "#dcc566"];

/** So that the same thing is always painted the same way. */
export const dice = (seed: number) => {
  let s = (Math.abs(Math.round(seed)) * 7919 + 13) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const rgb = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
};
export const mix = (a: string, b: string, k: number) => {
  const to = rgb(b);
  const all = rgb(a).map((v, i) => Math.round(v + ((to[i] as number) - v) * k));
  return `#${all.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
};
export const clear = (hex: string, much: number) => `rgb(${rgb(hex).join(" ")} / ${much})`;
/** A sheet to paint one thing on. */
export function sheet(w: number, h: number): readonly [HTMLCanvasElement, Pen] {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.ceil(w), Math.ceil(h)];
  return [canvas, canvas.getContext("2d") as Pen];
}
export const trace = (c: Pen, points: readonly Spot[], closed = false) => {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  if (closed) c.closePath();
};
const last = <V>(all: readonly V[]) => all[all.length - 1] as V;

/** A line of a pen: thicker below and on the right, and never quite even. */
export function ink(
  c: Pen,
  points: readonly Spot[],
  wide: number,
  { closed = false, seed = 3, color = INK, much = 0.92 } = {},
) {
  const rnd = dice(seed);
  const all = closed ? [...points, points[0] as Spot] : points;
  c.save();
  c.strokeStyle = clear(color, much);
  c.lineCap = "round";
  let k = 0.7;
  all.forEach(([x, y], i) => {
    if (!i) return;
    const [a, b] = all[i - 1] as Spot;
    const way = Math.atan2(y - b, x - a);
    k += (0.55 + 0.5 * rnd() - k) * 0.25;
    c.lineWidth = wide * (k + 0.45 * Math.max(0, -Math.cos(way)) + 0.2 * Math.max(0, Math.sin(way)));
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(x, y);
    c.stroke();
  });
  c.restore();
}
/** A curve that bends towards two points on its way. */
export const bend = (a: Spot, b: Spot, d: Spot, e: Spot, n = 24): Spot[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const [t, u] = [i / n, 1 - i / n];
    const at = (k: 0 | 1) =>
      u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * d[k] + t * t * t * e[k];
    return [at(0), at(1)];
  });
/** A curve that goes through all of them. */
export function through(points: readonly Spot[], n = 12): Spot[] {
  const all: Spot[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i] as Spot, points[i + 1] as Spot];
    const [p, q] = [points[i - 1] ?? a, points[i + 2] ?? b];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at = (j: 0 | 1) =>
        0.5 *
        (2 * a[j] +
          (b[j] - p[j]) * t +
          (2 * p[j] - 5 * a[j] + 4 * b[j] - q[j]) * t * t +
          (3 * a[j] - p[j] - 3 * b[j] + q[j]) * t * t * t);
      all.push([at(0), at(1)]);
    }
  }
  return [...all, last(points)];
}
/** The way that is square to a curve, at one of its points. */
const across = (p: readonly Spot[], i: number): Spot => {
  const [a, b] = [p[Math.max(0, i - 1)] as Spot, p[Math.min(p.length - 1, i + 1)] as Spot];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
};
/** Beside a curve, so far from it. */
const beside = (p: readonly Spot[], far: (share: number) => number) =>
  p.map(([x, y], i): Spot => {
    const [a, b] = across(p, i);
    const k = far(i / (p.length - 1));
    return [x + a * k, y + b * k];
  });
export const along = beside;

/** Something round and long: a stem, an arm of a cactus, a root. The light comes from the left above. */
export function tube(
  c: Pen,
  p: readonly Spot[],
  size: number | ((share: number) => number),
  [dark, own, light]: Hue,
  { seed = 5, line = 2, grain = 1, round = true } = {},
) {
  const r = typeof size === "function" ? size : () => size;
  const [left, right] = [beside(p, r), beside(p, (t) => -r(t))];
  c.save();
  trace(c, [...left, ...[...right].reverse()], true);
  c.fillStyle = own;
  c.fill();
  c.clip();
  c.lineCap = c.lineJoin = "round";
  /** One broad stroke along all of it, so far from its middle towards the light. */
  const lay = (off: number, wide: number, color: string, much: number) => {
    c.strokeStyle = clear(color, much);
    const at = p.map(([x, y], i): Spot => {
      const [a, b] = across(p, i);
      const k = r(i / (p.length - 1)) * off * (a * -0.75 + b * -0.6 > 0 ? 1 : -1);
      return [x + a * k, y + b * k];
    });
    at.forEach(([x, y], i) => {
      if (!i) return;
      const [a, b] = at[i - 1] as Spot;
      c.lineWidth = Math.max(0.6, r(i / (p.length - 1)) * wide);
      c.beginPath();
      c.moveTo(a, b);
      c.lineTo(x, y);
      c.stroke();
    });
  };
  lay(-0.85, 0.9, dark, 0.55);
  lay(-0.65, 0.7, dark, 0.4);
  lay(-0.95, 0.5, mix(dark, "#0c1a2c", 0.5), 0.6);
  lay(0.35, 0.9, light, 0.28);
  lay(0.45, 0.5, light, 0.45);
  lay(0.5, 0.2, mix(light, "#fff6c8", 0.5), 0.6);
  const rnd = dice(seed);
  for (let i = 0; i < 26 * grain; i++) {
    const from = Math.floor(rnd() * (p.length - 4));
    const off = (rnd() * 2 - 1) * 0.9;
    const many = 2 + Math.floor(rnd() * 5);
    c.strokeStyle = clear(rnd() < 0.5 ? dark : light, 0.12 + rnd() * 0.2);
    c.lineWidth = 0.6 + rnd() * r(0.5) * 0.18;
    trace(
      c,
      p.slice(from, from + many + 1).map(([x, y], k): Spot => {
        const [a, b] = across(p, from + k);
        const far = r((from + k) / (p.length - 1)) * off;
        return [x + a * far, y + b * far];
      }),
    );
    c.stroke();
  }
  c.restore();
  if (!line) return;
  ink(c, left, line, { seed });
  ink(c, [...right].reverse(), line, { seed: seed + 1 });
  if (round) ink(c, [last(left), last(right)], line, { seed });
}

export interface LeafLook {
  /** How wide it is next to its length, and how far it bends. */
  wide?: number;
  curve?: number;
  hue?: Hue;
  seed?: number;
  /** How much light falls on it, from 0 to 1. */
  lit?: number;
  line?: number;
  veins?: number;
}
/** One leaf with its two halves and its veins, brush over brush. */
export function leaf(c: Pen, x: number, y: number, way: number, long: number, o: LeafLook = {}) {
  const { wide = 0.3, curve = 0.12, hue = GREEN, seed = 1, lit = 1, line = 1.6, veins = 6 } = o;
  const [dark, own, light] = hue;
  const rnd = dice(seed * 31 + 7);
  const n = 26;
  const [ca, sa] = [Math.cos(way), Math.sin(way)];
  const falls = curve * long * (ca >= 0 ? 1 : -1);
  const mid = Array.from({ length: n + 1 }, (_, i): Spot => {
    const t = i / n;
    const [u, v] = [t * long, falls * t * t];
    return [x + ca * u - sa * v, y + sa * u + ca * v];
  });
  const half = (t: number) =>
    long *
    wide *
    0.5 *
    Math.sin(Math.PI * Math.min(1, t ** 0.72)) ** 0.85 *
    (1 + 0.03 * Math.sin(t * 19 + seed));
  const [one, two] = [beside(mid, half), beside(mid, (t) => -half(t))];
  const up = across(mid, 8)[1] < 0 ? 1 : -1;
  const [high, low] = up > 0 ? [one, two] : [two, one];
  const whole = [...one, ...[...two].reverse()];
  const all = () => c.fillRect(x - long * 2, y - long * 2, long * 4, long * 4);
  c.save();
  c.shadowColor = "rgb(5 12 20 / 0.6)";
  c.shadowBlur = long * 0.07;
  c.shadowOffsetY = long * 0.05;
  trace(c, whole, true);
  c.fillStyle = own;
  c.fill();
  c.restore();
  c.save();
  trace(c, whole, true);
  c.clip();
  c.fillStyle = own;
  all();
  trace(c, [...mid, ...[...low].reverse()], true);
  c.fillStyle = clear(dark, 0.62);
  c.fill();
  const end = mid[n] as Spot;
  const g = c.createLinearGradient(x, y, end[0], end[1]);
  g.addColorStop(0, clear(dark, 0.75));
  g.addColorStop(0.35, clear(dark, 0));
  g.addColorStop(1, clear(light, 0.35 * lit));
  c.fillStyle = g;
  all();
  c.lineCap = "round";
  /** One stroke goes out from the middle, as the veins do. */
  const out = (t: number, side: number, far: number, color: string, much: number, thick: number) => {
    const i = Math.min(n - 1, Math.floor(t * n));
    const [a, b] = across(mid, i);
    const [p, q] = [mid[i] as Spot, mid[i + 1] as Spot];
    const step = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [dx, dy] = [(q[0] - p[0]) / step, (q[1] - p[1]) / step];
    const k = half(t) * far;
    const e = k * 0.75;
    c.strokeStyle = clear(color, much);
    c.lineWidth = thick;
    c.beginPath();
    c.moveTo(p[0], p[1]);
    c.quadraticCurveTo(
      p[0] + a * k * side * 0.55 + dx * e * 0.35,
      p[1] + b * k * side * 0.55 + dy * e * 0.35,
      p[0] + a * k * side + dx * e,
      p[1] + b * k * side + dy * e,
    );
    c.stroke();
  };
  const many = Math.min(150, 26 + long * 0.5);
  for (let i = 0; i < many; i++) {
    const side = rnd() < 0.5 ? 1 : -1;
    const color = side === up ? (rnd() < 0.72 * lit ? light : own) : rnd() < 0.7 ? dark : own;
    out(
      0.04 + rnd() * 0.9,
      side,
      0.5 + rnd() * 0.6,
      color,
      0.1 + rnd() * 0.22,
      long * (0.008 + rnd() * 0.022),
    );
  }
  for (let i = 1; i <= veins; i++)
    for (const side of [1, -1]) {
      const t = 0.08 + (0.78 * (i - 0.5)) / veins;
      out(t, side, 1.02, dark, 0.55, long * 0.009);
      out(t + 0.012, side, 0.96, side === up ? mix(light, "#fff6c8", 0.3) : own, 0.5, long * 0.006);
    }
  // A soft gleam on the half that looks up.
  const at = mid[Math.floor(n * 0.42)] as Spot;
  const [a, b] = across(mid, 11);
  const k = half(0.42) * 0.55 * up;
  const shine = c.createRadialGradient(
    at[0] + a * k,
    at[1] + b * k,
    0,
    at[0] + a * k,
    at[1] + b * k,
    long * 0.26,
  );
  shine.addColorStop(0, clear(mix(light, "#fffbe0", 0.55), 0.5 * lit));
  shine.addColorStop(1, clear(light, 0));
  c.fillStyle = shine;
  all();
  c.restore();
  ink(c, mid, line * 0.9, { seed, much: 0.75 });
  ink(c, high, line * 0.8, { seed: seed + 2 });
  ink(c, low, line * 1.25, { seed: seed + 3 });
}
/** The lamp above and the night below, over all that was painted on a sheet. */
export function lit(c: Pen, w: number, h: number, much = 1) {
  c.save();
  c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, `rgb(255 232 150 / ${0.2 * much})`);
  g.addColorStop(0.5, "rgb(255 232 150 / 0)");
  g.addColorStop(1, "rgb(10 20 52 / 0.42)");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.restore();
}
