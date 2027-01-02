import {
  bend,
  clear,
  dice,
  type Hue,
  INK,
  ink,
  leaf,
  mix,
  type Pen,
  type Spot,
  sheet,
  through,
  trace,
  tube,
} from "./brush";

const { PI } = Math;
const TAU = PI * 2;
/** Colours on a line, each at its share of the way. */
const shades = (g: CanvasGradient, ...all: readonly (readonly [at: number, color: string])[]) => {
  for (const [at, color] of all) g.addColorStop(at, color);
  return g;
};
const oval = (x: number, y: number, rx: number, ry: number, n = 48): Spot[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * rx, y + Math.sin((i / n) * TAU) * ry]);
const speck = (c: Pen, x: number, y: number, rx: number, ry: number, turn: number) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
  c.fill();
};

/** How high a pot is next to its width, and how much of its sheet it takes. */
export const POT = { high: 1.02, wide: 1.3, tall: 1.16 } as const;
export function pot(size: number) {
  const high = size * POT.high;
  const [canvas, c] = sheet(size * POT.wide, high * POT.tall);
  const line = Math.max(1, size * 0.011);
  const across = (u: number) => size * (0.15 + u);
  c.save();
  c.translate(size * 0.7, high * 1.01);
  c.scale(1, 0.16);
  c.fillStyle = shades(
    c.createRadialGradient(0, 0, 0, 0, 0, size * 0.6),
    [0, "rgb(2 6 16 / 0.85)"],
    [0.6, "rgb(2 6 16 / 0.5)"],
    [1, "rgb(2 6 16 / 0)"],
  );
  speck(c, 0, 0, size * 0.6, size * 0.6, 0);
  c.restore();
  const arc = (a: number, b: number, y: number, d: number, n = 16) =>
    Array.from(
      { length: n + 1 },
      (_, i): Spot => [across(a + ((b - a) * i) / n), y + d * Math.sin((PI * i) / n)],
    );
  const body: Spot[] = [
    [across(0.09), high * 0.3],
    ...arc(0.2, 0.8, high * 0.965, high * 0.05),
    [across(0.91), high * 0.3],
  ];
  const rim = [...arc(0, 1, high * 0.3, high * 0.085), ...arc(1, 0, high * 0.125, high * 0.07)];
  const all = () => c.fillRect(0, 0, size * 1.4, high * 1.2);
  const clay = (shape: readonly Spot[], y0: number, y1: number, seed: number) => {
    c.save();
    trace(c, shape, true);
    c.clip();
    c.fillStyle = shades(
      c.createLinearGradient(across(0), 0, across(1), 0),
      [0, "#7a3a24"],
      [0.16, "#c56a3c"],
      [0.3, "#f0a468"],
      [0.42, "#d0743f"],
      [0.68, "#9a4a2b"],
      [0.88, "#5e291d"],
      [1, "#7d4634"],
    );
    all();
    const rnd = dice(seed);
    for (let i = 0; i < 90; i++) {
      const y = y0 + rnd() * (y1 - y0);
      const a = rnd();
      const b = Math.min(1, a + 0.06 + rnd() * 0.22);
      c.strokeStyle = clear(rnd() < 0.45 ? "#efa266" : "#4d2119", 0.08 + rnd() * 0.2);
      c.lineWidth = size * (0.004 + rnd() * 0.016);
      trace(c, arc(a, b, y, high * 0.02 * rnd(), 6));
      c.stroke();
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = clear(rnd() < 0.5 ? "#f6d9b4" : "#2c1512", 0.1 + rnd() * 0.22);
      speck(
        c,
        across(rnd()),
        y0 + rnd() * (y1 - y0),
        size * (0.006 + rnd() * 0.022),
        size * (0.004 + rnd() * 0.01),
        rnd() * 3,
      );
    }
    c.fillStyle = shades(
      c.createLinearGradient(0, y0, 0, y1),
      [0, "rgb(255 226 160 / 0.22)"],
      [0.35, "rgb(255 226 160 / 0)"],
      [1, "rgb(12 14 44 / 0.5)"],
    );
    all();
    c.restore();
  };
  clay(body, high * 0.3, high, 5);
  c.save();
  trace(c, body, true);
  c.clip();
  c.fillStyle = shades(
    c.createLinearGradient(0, high * 0.34, 0, high * 0.5),
    [0, "rgb(28 8 14 / 0.72)"],
    [1, "rgb(28 8 14 / 0)"],
  );
  c.fillRect(0, high * 0.3, size * 1.4, high * 0.24);
  c.restore();
  ink(c, body, line, { closed: true, seed: 3 });
  clay(rim, high * 0.12, high * 0.38, 8);
  // The opening, and the earth in it.
  const mouth = oval(across(0.5), high * 0.125, size * 0.5, high * 0.078);
  c.save();
  trace(c, mouth, true);
  c.fillStyle = "#3a1a14";
  c.fill();
  c.clip();
  trace(c, oval(across(0.5), high * 0.135, size * 0.455, high * 0.062), true);
  c.fillStyle = "#2b1a14";
  c.fill();
  c.clip();
  const rnd = dice(21);
  for (let i = 0; i < 120; i++) {
    c.fillStyle = clear(["#5b3a28", "#7a5236", "#3a241a", "#8d6646"][i % 4] as string, 0.85);
    speck(
      c,
      across(0.05 + rnd() * 0.9),
      high * (0.075 + rnd() * 0.125),
      size * (0.008 + rnd() * 0.018),
      size * (0.005 + rnd() * 0.009),
      rnd() * 3,
    );
  }
  c.restore();
  ink(c, mouth, line * 0.9, { closed: true, seed: 6 });
  ink(c, rim, line * 1.05, { closed: true, seed: 9 });
  c.strokeStyle = "rgb(255 226 176 / 0.55)";
  c.lineWidth = line * 0.8;
  trace(c, arc(0.08, 0.5, high * 0.165, high * 0.052));
  c.stroke();
  return canvas;
}

/** A lamp of a greenhouse: enamel, a warm inside, and an arm behind. */
export function lamp(w: number, h: number) {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(1, w * 0.012);
  tube(
    c,
    bend([w * 0.93, h], [w * 0.99, h * 0.45], [w * 0.9, h * 0.02], [w * 0.42, h * 0.065], 40),
    w * 0.027,
    ["#14202b", "#3c5361", "#9db9bd"],
    { line, seed: 3 },
  );
  const [x, y, r] = [w * 0.42, h * 0.2, w * 0.36];
  const dome = [
    ...bend(
      [x - r, y],
      [x - r * 0.9, y - r * 0.62],
      [x - r * 0.35, y - r * 0.72],
      [x - r * 0.2, y - r * 0.98],
      14,
    ),
    ...bend(
      [x + r * 0.2, y - r * 0.98],
      [x + r * 0.35, y - r * 0.72],
      [x + r * 0.9, y - r * 0.62],
      [x + r, y],
      14,
    ),
  ];
  c.save();
  trace(c, dome, true);
  c.clip();
  c.fillStyle = shades(
    c.createLinearGradient(x - r, 0, x + r, 0),
    [0, "#2f4a56"],
    [0.22, "#7fa3a8"],
    [0.34, "#c8dedb"],
    [0.46, "#6d929a"],
    [0.8, "#2c434f"],
    [1, "#456470"],
  );
  c.fillRect(0, 0, w, h);
  const rnd = dice(5);
  for (let i = 0; i < 46; i++) {
    const u = rnd() * 2 - 1;
    c.strokeStyle = clear(rnd() < 0.5 ? "#1b2c38" : "#b9d3d0", 0.1 + rnd() * 0.18);
    c.lineWidth = w * (0.004 + rnd() * 0.012);
    c.beginPath();
    c.moveTo(x + u * r * 0.2, y - r);
    c.quadraticCurveTo(x + u * r * 0.6, y - r * 0.6, x + u * r, y);
    c.stroke();
  }
  c.fillStyle = shades(
    c.createLinearGradient(0, y - r * 0.25, 0, y),
    [0, "rgb(255 214 130 / 0)"],
    [1, "rgb(255 206 110 / 0.55)"],
  );
  c.fillRect(0, 0, w, h);
  c.restore();
  ink(c, dome, line, { closed: true, seed: 4 });
  const mouth = oval(x, y, r, r * 0.17, 32);
  c.fillStyle = shades(
    c.createRadialGradient(x, y, 0, x, y, r),
    [0, "#fffbe2"],
    [0.5, "#ffe08c"],
    [1, "#d8953c"],
  );
  trace(c, mouth, true);
  c.fill();
  ink(c, mouth, line * 0.9, { closed: true, seed: 7 });
  return canvas;
}
/** The light under it. */
export function beam(w: number, h: number) {
  const [canvas, c] = sheet(w, h);
  c.fillStyle = shades(
    c.createLinearGradient(0, 0, 0, h),
    [0, "rgb(255 232 160 / 0.6)"],
    [0.6, "rgb(255 222 140 / 0.26)"],
    [1, "rgb(255 222 140 / 0.05)"],
  );
  c.filter = `blur(${w * 0.035}px)`;
  trace(
    c,
    [
      [w * 0.27, 0],
      [w * 0.73, 0],
      [w * 0.95, h * 0.97],
      [w * 0.05, h * 0.97],
    ],
    true,
  );
  c.fill();
  return canvas;
}
/** A glass bell. It is dark under it, or cold: then mist lies in it, and the glass is wet. */
export function bell(w: number, h: number, kind: "dark" | "cold") {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(1, w * 0.012);
  const dark = kind === "dark";
  const edge: Spot[] = [
    [w * 0.04, h * 0.99],
    ...Array.from({ length: 25 }, (_, i): Spot => {
      const a = (i / 24) * PI;
      return [w / 2 - Math.cos(a) * w * 0.46, w * 0.5 - Math.sin(a) * w * 0.46];
    }),
    [w * 0.96, h * 0.99],
  ];
  c.save();
  trace(c, edge, true);
  c.clip();
  c.fillStyle = dark
    ? shades(c.createLinearGradient(0, 0, w, h), [0, "rgb(24 30 66 / 0.86)"], [1, "rgb(4 7 24 / 0.93)"])
    : shades(
        c.createLinearGradient(0, 0, 0, h),
        [0, "rgb(120 178 228 / 0.2)"],
        [0.5, "rgb(132 190 236 / 0.34)"],
        [1, "rgb(196 226 246 / 0.66)"],
      );
  c.fillRect(0, 0, w, h);
  const rnd = dice(4);
  if (!dark) {
    // Mist, which is thickest at the ground.
    for (let i = 0; i < 26; i++) {
      const low = rnd() ** 0.6;
      const [x, y, r] = [w * rnd(), h * (0.3 + 0.7 * low), w * (0.14 + 0.2 * rnd())];
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
      const much = 0.1 + 0.16 * low;
      c.save();
      c.translate(x, y);
      c.scale(1.5, 0.5);
      c.fillStyle = shades(g, [0, `rgb(226 241 252 / ${much})`], [1, "rgb(226 241 252 / 0)"]);
      c.fillRect(-r, -r, r * 2, r * 2);
      c.restore();
    }
    // Small drops on the glass.
    for (let i = 0; i < 60; i++) {
      const side = rnd() < 0.5 ? 0.05 + rnd() * 0.17 : 0.95 - rnd() * 0.17;
      const [x, y, r] = [w * side, h * (0.16 + rnd() * 0.8), w * (0.006 + rnd() * 0.013)];
      c.fillStyle = "rgb(24 66 108 / 0.45)";
      speck(c, x + r * 0.3, y + r * 0.4, r, r * 1.25, 0);
      c.fillStyle = "rgb(214 238 252 / 0.85)";
      speck(c, x, y, r * 0.85, r * 1.1, 0);
    }
  }
  for (const [x, wide, much] of [
    [0.12, 0.07, 0.3],
    [0.22, 0.025, 0.2],
    [0.88, 0.035, 0.16],
  ] as const) {
    c.save();
    c.filter = `blur(${w * 0.008}px)`;
    c.strokeStyle = `rgb(226 240 255 / ${much})`;
    c.lineWidth = w * wide;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(w * x, h * 0.9);
    c.lineTo(w * x, w * 0.52);
    c.quadraticCurveTo(w * (x + 0.02), w * 0.25, w * (x < 0.5 ? x + 0.2 : x - 0.14), w * 0.13);
    c.stroke();
    c.restore();
  }
  c.restore();
  ink(c, edge, line * 1.1, { closed: true, seed: 5, color: dark ? "#9fb6e6" : "#cfe8fb", much: 0.9 });
  return canvas;
}

const DRY: Hue = ["#8d7350", "#e6d6ae", "#fffbe6"];
const ROTTEN: Hue = ["#2b170f", "#6b432a", "#93683f"];
interface Bed {
  /** Where its left side is at each height, and how low the roots may go. */
  left(y: number): number;
  right(y: number): number;
  low: number;
  line: number;
  wet: boolean;
}
/** A root that looks for its way down, with smaller ones and with its fine hairs. */
function root(
  c: Pen,
  b: Bed,
  from: Spot,
  way: number,
  long: number,
  wide: number,
  deep: number,
  seed: number,
) {
  const rnd = dice(seed);
  let [[x, y], a] = [from, way];
  const p: Spot[] = [from];
  for (let i = 0; i < 6; i++) {
    a += (rnd() - 0.5) * 0.75 + (PI / 2 - a) * 0.1;
    x = Math.max(b.left(y), Math.min(b.right(y), x + (Math.cos(a) * long) / 6));
    y = Math.min(b.low, y + (Math.sin(a) * long) / 6);
    p.push([x, y]);
  }
  const line = through(p, 7);
  if (!b.wet) {
    c.strokeStyle = "rgb(255 250 226 / 0.5)";
    c.lineWidth = b.line * 0.5;
    for (let i = 6; i < line.length - 1; i += 2) {
      const [[u, v], [s, t]] = [line[i] as Spot, line[i + 1] as Spot];
      const k = (wide * 2.4) / (Math.hypot(s - u, t - v) || 1);
      for (const e of [-k, k]) {
        c.beginPath();
        c.moveTo(u, v);
        c.lineTo(u - (t - v) * e + 2, v + (s - u) * e + 2);
        c.stroke();
      }
    }
  }
  if (deep)
    for (const i of [2, 3, 4])
      root(
        c,
        b,
        p[i] as Spot,
        a + (i % 2 ? 1 : -1) * (0.7 + rnd() * 0.4),
        long * 0.46,
        wide * 0.55,
        deep - 1,
        seed * 3 + i,
      );
  tube(c, line, (t) => wide * (1.05 - 0.78 * t), b.wet ? ROTTEN : DRY, { line: b.line, seed, grain: 0.5 });
}
/** Crumbs of earth. What is between them is air, or water. */
function crumbs(
  c: Pen,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  s: number,
  wet: boolean,
) {
  const rnd = dice(12);
  const line = s * 0.075;
  const all: (readonly [x: number, y: number, r: number, z: number])[] = [];
  for (let y = y0 + s * 0.3, j = 0; y < y1; y += s * 0.84, j++)
    for (let x = x0; x < x1; x += s)
      all.push([
        x + ((j % 2) * s) / 2 + (rnd() - 0.5) * s * 0.34,
        y + (rnd() - 0.5) * s * 0.3,
        s * (0.34 + rnd() * 0.15),
        rnd(),
      ]);
  if (!wet)
    for (const [x, y, r] of all) {
      const [u, v] = [x + s * 0.5, y + s * 0.1];
      c.fillStyle = shades(
        c.createRadialGradient(u, v, 0, u, v, r * 0.95),
        [0, "rgb(232 244 250 / 0.95)"],
        [0.6, "rgb(196 222 236 / 0.6)"],
        [1, "rgb(196 222 236 / 0)"],
      );
      c.fillRect(u - s, v - s, s * 2, s * 2);
    }
  for (let i = 0; i < 260; i++) {
    c.fillStyle = wet ? "rgb(44 52 66 / 0.85)" : clear(i % 2 ? "#4b2e1e" : "#6b452d", 0.9);
    const r = s * (0.08 + rnd() * 0.15);
    speck(c, x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), r, r * 0.8, rnd() * 3);
  }
  for (const [x, y, r, z] of all) {
    const shape = Array.from({ length: 11 }, (_, i): Spot => {
      const a = (i / 11) * TAU;
      const k = r * (0.82 + 0.32 * Math.abs(Math.sin(i * 7.3 + z * 40)));
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.88];
    });
    const base = ["#6e472e", "#5a3824", "#7f5537", "#4b2e1e"][Math.floor(z * 4)] as string;
    c.save();
    trace(c, shape, true);
    c.fillStyle = wet ? mix(base, "#1c2f4c", 0.38) : base;
    c.fill();
    c.clip();
    c.fillStyle = shades(
      c.createRadialGradient(x - r * 0.4, y - r * 0.5, 0, x, y, r * 1.3),
      [0, wet ? "rgb(150 190 215 / 0.35)" : "rgb(238 190 130 / 0.5)"],
      [0.5, "rgb(120 80 50 / 0)"],
      [1, "rgb(12 6 10 / 0.65)"],
    );
    c.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = clear(i % 2 ? "#2b170f" : "#b98a5c", 0.35);
      const k = r * (0.05 + rnd() * 0.09);
      speck(c, x + (rnd() - 0.5) * r * 1.5, y + (rnd() - 0.5) * r * 1.3, k, k, 0);
    }
    c.restore();
    ink(c, shape, line, { closed: true, seed: Math.floor(z * 90), much: 0.7 });
  }
}
const earth = (c: Pen, y0: number, y1: number, wet: boolean) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  return wet
    ? shades(g, [0, "#7cc4e8"], [0.1, "#3f92cf"], [1, "#154a8c"])
    : shades(g, [0, "#1c130f"], [1, "#140d0c"]);
};
/** A pot cut open, so that one sees the earth and the roots in it. Between the crumbs there is air, or water. */
export function cut(w: number, h: number, wet: boolean) {
  const [canvas, c] = sheet(w, h);
  const line = Math.max(1, w * 0.006);
  const [y0, y1, wall] = [h * 0.09, h * 0.93, w * 0.055];
  const left = (y: number) => w * (0.1 + (0.115 * (y - y0)) / (y1 - y0));
  const right = (y: number) => w - left(y);
  const inside: Spot[] = [
    [left(y0) + wall, y0],
    [right(y0) - wall, y0],
    [right(y1) - wall, y1 - wall],
    [left(y1) + wall, y1 - wall],
  ];
  const [lip, under] = [w * 0.035, y0 + h * 0.075];
  const outside: Spot[] = [
    [left(y0) - lip, y0 - h * 0.035],
    [left(y0) - lip, y0 + h * 0.07],
    [left(under), under],
    [left(y1), y1],
    [right(y1), y1],
    [right(under), under],
    [right(y0) + lip, y0 + h * 0.07],
    [right(y0) + lip, y0 - h * 0.035],
  ];
  const rnd = dice(12);
  c.save();
  trace(c, outside, true);
  c.clip();
  c.fillStyle = shades(
    c.createLinearGradient(0, 0, w, 0),
    [0, "#8a4127"],
    [0.1, "#e08a52"],
    [0.2, "#b25a33"],
    [0.8, "#93472b"],
    [1, "#552419"],
  );
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = clear(rnd() < 0.5 ? "#f2bb88" : "#3b1712", 0.12 + rnd() * 0.25);
    speck(c, rnd() * w, rnd() * h, w * (0.003 + rnd() * 0.012), w * (0.002 + rnd() * 0.007), rnd() * 3);
  }
  c.restore();
  const top = y0 + h * 0.045;
  c.save();
  trace(c, inside, true);
  c.clip();
  c.fillStyle = earth(c, y0, y1, wet);
  c.fillRect(0, wet ? y0 + h * 0.012 : top, w, h);
  crumbs(c, [w * 0.1, top, w * 0.92, y1], w * 0.078, wet);
  if (wet) {
    c.save();
    c.globalCompositeOperation = "soft-light";
    c.fillStyle = shades(
      c.createLinearGradient(0, y0, 0, y1),
      [0, "rgb(140 210 250 / 0.55)"],
      [1, "rgb(20 70 150 / 0.6)"],
    );
    c.fillRect(0, 0, w, h);
    c.restore();
    c.fillStyle = "rgb(190 232 250 / 0.75)";
    speck(c, w / 2, y0 + h * 0.014, w * 0.36, h * 0.007, 0);
  }
  const bed: Bed = {
    left: (y) => left(y) + wall * 1.5,
    right: (y) => right(y) - wall * 1.5,
    low: y1 - wall * 1.6,
    line,
    wet,
  };
  const ways = wet
    ? [
        [1.15, 0.3],
        [1.6, 0.36],
        [2.1, 0.28],
      ]
    : [
        [0.85, 0.5],
        [1.2, 0.62],
        [1.55, 0.72],
        [1.95, 0.62],
        [2.3, 0.5],
      ];
  ways.forEach(([a = 0, long = 0], i) => {
    root(c, bed, [w / 2, top - h * 0.005], a, h * long, w * 0.0165, wet ? 0 : 1, 11 + i * 5);
  });
  c.restore();
  ink(c, inside, line * 1.5, { closed: true, seed: 2 });
  ink(c, outside, line * 1.8, { closed: true, seed: 8 });
  return canvas;
}

/** A piece of the stem of a cactus, cut across: a thick skin, and much that is wet inside. */
export function stemCut(w: number) {
  const [canvas, c] = sheet(w, w);
  const [m, line] = [w / 2, w * 0.007];
  const rim = (size: number) =>
    Array.from({ length: 120 }, (_, i): Spot => {
      const a = (i / 120) * TAU;
      const r = w * size * (1 + 0.085 * Math.cos(a * 11));
      return [m + Math.cos(a) * r, m + Math.sin(a) * r * 0.96];
    });
  c.save();
  c.shadowColor = "rgb(0 0 0 / 0.6)";
  c.shadowBlur = w * 0.05;
  c.shadowOffsetY = w * 0.03;
  trace(c, rim(0.41), true);
  c.fillStyle = "#2b6645";
  c.fill();
  c.restore();
  c.save();
  trace(c, rim(0.375), true);
  c.clip();
  c.fillStyle = shades(
    c.createRadialGradient(m * 0.85, m * 0.8, 0, m, m, w * 0.4),
    [0, "#eafac4"],
    [0.5, "#b7dd88"],
    [1, "#6fae5f"],
  );
  c.fillRect(0, 0, w, w);
  const rnd = dice(8);
  for (let i = 0; i < 190; i++) {
    const [a, d, r] = [rnd() * TAU, Math.sqrt(rnd()) * w * 0.35, w * (0.014 + rnd() * 0.02)];
    if (d < w * 0.07) continue;
    drop(c, m + Math.cos(a) * d, m + Math.sin(a) * d * 0.96, r);
    c.strokeStyle = "rgb(20 70 90 / 0.45)";
    c.lineWidth = line * 0.6;
    c.stroke();
  }
  c.fillStyle = "#e6dcae";
  speck(c, m, m, w * 0.055, w * 0.055, 0);
  c.fillStyle = "#9a7a46";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    speck(c, m + Math.cos(a) * w * 0.085, m + Math.sin(a) * w * 0.085, w * 0.016, w * 0.009, a);
  }
  c.restore();
  ink(c, rim(0.375), line, { closed: true, seed: 3 });
  ink(c, rim(0.41), line * 1.7, { closed: true, seed: 6 });
  c.strokeStyle = "#fff3cf";
  c.lineWidth = line * 0.9;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    const [x, y] = [m + Math.cos(a) * w * 0.445, m + Math.sin(a) * w * 0.43];
    for (const b of [-0.5, 0, 0.5]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a + b) * w * 0.045, y + Math.sin(a + b) * w * 0.045);
      c.stroke();
    }
  }
  return canvas;
}
/** Something round and full of water. Its shape stays, for whoever wants a line around it. */
export function drop(c: Pen, x: number, y: number, r: number) {
  c.fillStyle = shades(
    c.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r),
    [0, "rgb(244 255 255 / 0.95)"],
    [0.45, "rgb(142 214 240 / 0.75)"],
    [1, "rgb(58 140 190 / 0.55)"],
  );
  speck(c, x, y, r, r, 0);
}

const SAND: Hue = ["#8a5630", "#d09a5c", "#f6d798"];
/** What lies in a lens: each fills a square. */
export const LENSES = {
  /** The sun over the desert. */
  sun(c: Pen, w: number) {
    c.fillStyle = shades(
      c.createLinearGradient(0, 0, 0, w),
      [0, "#e88f3c"],
      [0.45, "#ffd98a"],
      [0.7, "#fff0c0"],
    );
    c.fillRect(0, 0, w, w);
    c.fillStyle = shades(
      c.createRadialGradient(w * 0.5, w * 0.34, 0, w * 0.5, w * 0.34, w * 0.42),
      [0, "#ffffff"],
      [0.28, "#fff7cf"],
      [0.34, "rgb(255 240 170 / 0.75)"],
      [1, "rgb(255 226 130 / 0)"],
    );
    c.fillRect(0, 0, w, w);
    dunes(c, w, 0.62);
  },
  /** One small cloud over ground that the sun has split. */
  rain(c: Pen, w: number) {
    c.fillStyle = shades(c.createLinearGradient(0, 0, 0, w), [0, "#5f9cc4"], [0.6, "#f2d6a4"]);
    c.fillRect(0, 0, w, w);
    dunes(c, w, 0.56);
    c.save();
    c.shadowColor = "rgb(40 50 80 / 0.4)";
    c.shadowBlur = w * 0.04;
    for (const [x, y, r] of [
      [0.41, 0.27, 0.07],
      [0.5, 0.23, 0.1],
      [0.6, 0.27, 0.075],
      [0.5, 0.295, 0.06],
    ] as const) {
      c.fillStyle = shades(
        c.createRadialGradient(w * (x - 0.03), w * (y - 0.04), 0, w * x, w * y, w * r),
        [0, "#ffffff"],
        [1, "#b9c8d6"],
      );
      speck(c, w * x, w * y, w * r, w * r * 0.9, 0);
    }
    c.restore();
    for (const [x, y] of [
      [0.44, 0.43],
      [0.53, 0.47],
      [0.59, 0.42],
    ] as const)
      drop(c, w * x, w * y, w * 0.018);
    const rnd = dice(17);
    for (let i = 0; i < 13; i++) {
      const p: Spot[] = [[w * rnd(), w * (0.72 + rnd() * 0.26)]];
      let a = rnd() * TAU;
      for (let k = 0; k < 5; k++) {
        const [x, y] = p[k] as Spot;
        a += (rnd() - 0.5) * 1.5;
        p.push([x + Math.cos(a) * w * 0.05, y + Math.sin(a) * w * 0.022]);
      }
      ink(c, p, w * 0.008, { seed: i, color: "#5d3219", much: 0.8 });
    }
  },
  stem(c: Pen, w: number) {
    night(c, w);
    c.drawImage(stemCut(w * 0.86), w * 0.07, w * 0.07);
  },
  /** A wide leaf that loses water, and thorns that lose hardly any. */
  leaves(c: Pen, w: number) {
    night(c, w);
    leaf(c, w * 0.07, w * 0.74, -0.78, w * 0.6, { wide: 0.5, line: w * 0.006, veins: 7, seed: 4 });
    for (const [x, y] of [
      [0.2, 0.3],
      [0.29, 0.2],
      [0.42, 0.17],
      [0.36, 0.3],
    ] as const)
      drop(c, w * x, w * y, w * 0.02);
    const p = bend([w * 0.74, w * 1.02], [w * 0.75, w * 0.8], [w * 0.72, w * 0.5], [w * 0.75, w * 0.2], 30);
    tube(
      c,
      p,
      (t) => w * 0.15 * (t > 0.75 ? Math.sqrt(Math.max(0.001, 1 - ((t - 0.75) / 0.25) ** 2)) : 1),
      ["#173f38", "#35774a", "#9cc35c"],
      {
        line: w * 0.007,
        seed: 7,
        grain: 2,
        round: false,
      },
    );
    const rnd = dice(5);
    for (let i = 0; i < 11; i++) {
      const [x, y] = [w * (0.66 + 0.09 * (i % 3)), w * (0.3 + 0.062 * i)];
      c.lineWidth = w * 0.008;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + rnd();
        c.strokeStyle = "#fff3cf";
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * w * 0.05, y + Math.sin(a) * w * 0.05);
        c.stroke();
      }
    }
  },
  /** Roots that lie wide and not deep, under the sand. */
  root(c: Pen, w: number) {
    c.fillStyle = shades(c.createLinearGradient(0, 0, 0, w), [0, "#26456a"], [0.33, "#d9a468"]);
    c.fillRect(0, 0, w, w * 0.4);
    c.fillStyle = shades(
      c.createLinearGradient(0, w * 0.3, 0, w),
      [0, "#c48a50"],
      [0.3, "#8d5a34"],
      [1, "#4a2a1c"],
    );
    c.fillRect(0, w * 0.34, w, w);
    const rnd = dice(3);
    for (let i = 0; i < 500; i++) {
      c.fillStyle = clear(i % 2 ? "#f2cd90" : "#3c2014", 0.16 + rnd() * 0.3);
      const r = w * (0.003 + rnd() * 0.008);
      speck(c, rnd() * w, w * (0.35 + rnd() * 0.65), r, r * 0.7, rnd() * 3);
    }
    const bed: Bed = {
      left: () => w * 0.02,
      right: () => w * 0.98,
      low: w * 0.72,
      line: w * 0.005,
      wet: false,
    };
    [0.12, 0.5, 2.64, 3.02, 1.5].forEach((a, i) => {
      root(c, bed, [w / 2, w * 0.38], a, w * (i === 4 ? 0.24 : 0.5), w * 0.017, 1, 21 + i * 4);
    });
    tube(
      c,
      bend([w / 2, w * 0.4], [w / 2, w * 0.3], [w / 2, w * 0.1], [w / 2, -w * 0.05], 24),
      w * 0.11,
      ["#173f38", "#35774a", "#9cc35c"],
      {
        line: w * 0.007,
        grain: 2,
      },
    );
  },
  /** A seed of a bean, open: a small plant, and the food around it. */
  seed(c: Pen, w: number) {
    night(c, w);
    // Like a kidney: round, and bent in below, where it hung.
    const shape = Array.from({ length: 64 }, (_, i): Spot => {
      const a = (i / 64) * TAU;
      const bent = Math.exp(-(((a - PI / 2) / 0.55) ** 2)) * 0.13;
      return [
        w * (0.5 + 0.33 * Math.cos(a)),
        w * (0.48 + 0.26 * Math.sin(a) - bent + 0.05 * Math.cos(a) ** 2),
      ];
    });
    c.save();
    c.shadowColor = "rgb(0 0 0 / 0.6)";
    c.shadowBlur = w * 0.05;
    trace(c, shape, true);
    c.fillStyle = "#8d4a2c";
    c.fill();
    c.restore();
    c.save();
    trace(c, shape, true);
    c.clip();
    c.fillStyle = shades(
      c.createRadialGradient(w * 0.44, w * 0.34, 0, w * 0.54, w * 0.5, w * 0.42),
      [0, "#fffbe6"],
      [0.6, "#f0dca6"],
      [1, "#b98c54"],
    );
    c.fillRect(0, 0, w, w);
    c.strokeStyle = "#8d4a2c";
    c.lineWidth = w * 0.05;
    trace(c, shape, true);
    c.stroke();
    c.restore();
    ink(c, shape, w * 0.009, { closed: true, seed: 4 });
    // The small plant lies in its bend.
    tube(
      c,
      bend([w * 0.52, w * 0.6], [w * 0.4, w * 0.6], [w * 0.34, w * 0.5], [w * 0.4, w * 0.42], 24),
      (t) => w * (0.016 + 0.016 * t),
      ["#a08a4a", "#e9dfa0", "#fffce0"],
      { line: w * 0.006 },
    );
    for (const a of [-0.6, 0.1])
      leaf(c, w * 0.39, w * 0.42, a, w * 0.2, { wide: 0.5, line: w * 0.005, veins: 3 });
  },
  /** A seed that drinks and swells until its skin opens. */
  drinks(c: Pen, w: number) {
    c.fillStyle = "#1c130f";
    c.fillRect(0, 0, w, w);
    crumbs(c, [0, 0, w, w], w * 0.13, false);
    const shape = oval(w * 0.5, w * 0.5, w * 0.25, w * 0.19);
    c.save();
    c.shadowColor = "rgb(0 0 0 / 0.8)";
    c.shadowBlur = w * 0.06;
    trace(c, shape, true);
    c.fillStyle = shades(
      c.createRadialGradient(w * 0.42, w * 0.4, 0, w * 0.5, w * 0.5, w * 0.27),
      [0, "#ffdcb4"],
      [0.5, "#c77a4c"],
      [1, "#6d3320"],
    );
    c.fill();
    c.restore();
    ink(c, shape, w * 0.01, { closed: true, seed: 2 });
    tube(
      c,
      bend([w * 0.66, w * 0.6], [w * 0.72, w * 0.64], [w * 0.7, w * 0.76], [w * 0.64, w * 0.84], 18),
      (t) => w * (0.034 - 0.022 * t),
      DRY,
      { line: w * 0.006 },
    );
    for (const [x, y, r] of [
      [0.2, 0.3, 0.04],
      [0.3, 0.2, 0.032],
      [0.74, 0.26, 0.04],
      [0.82, 0.42, 0.03],
      [0.2, 0.62, 0.036],
      [0.34, 0.78, 0.03],
    ] as const)
      drop(c, w * x, w * y, w * r);
  },
  /** A thermometer that stands in warm earth. */
  warm(c: Pen, w: number) {
    c.fillStyle = shades(
      c.createLinearGradient(0, 0, 0, w),
      [0, "#20385a"],
      [0.5, "#9a5a3c"],
      [1, "#f0a45a"],
    );
    c.fillRect(0, 0, w, w);
    const glass = (r: number, color: string) => {
      c.strokeStyle = c.fillStyle = color;
      c.lineCap = "round";
      c.lineWidth = r * 2;
      c.beginPath();
      c.moveTo(w / 2, w * 0.2);
      c.lineTo(w / 2, w * 0.68);
      c.stroke();
      speck(c, w / 2, w * 0.74, r * 1.75, r * 1.75, 0);
    };
    glass(w * 0.074, INK);
    glass(w * 0.064, "#e4f2fa");
    glass(w * 0.046, "#8fb0c4");
    c.strokeStyle = c.fillStyle = "#e5432f";
    c.lineWidth = w * 0.055;
    c.beginPath();
    c.moveTo(w / 2, w * 0.4);
    c.lineTo(w / 2, w * 0.7);
    c.stroke();
    speck(c, w / 2, w * 0.74, w * 0.086, w * 0.086, 0);
    c.fillStyle = "rgb(255 255 255 / 0.7)";
    speck(c, w * 0.47, w * 0.71, w * 0.02, w * 0.03, 0.5);
    c.strokeStyle = "#ffffff";
    c.lineWidth = w * 0.012;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(w * 0.6, w * (0.2 + i * 0.05));
      c.lineTo(w * (i % 2 ? 0.64 : 0.68), w * (0.2 + i * 0.05));
      c.stroke();
    }
  },
  /** Between the crumbs of the earth there is air. */
  soil(c: Pen, w: number) {
    c.fillStyle = "#1c130f";
    c.fillRect(0, 0, w, w);
    crumbs(c, [0, 0, w, w], w * 0.17, false);
  },
} as const;
export type Lens = keyof typeof LENSES;
const night = (c: Pen, w: number) => {
  c.fillStyle = shades(
    c.createRadialGradient(w / 2, w * 0.35, 0, w / 2, w / 2, w / 2),
    [0, "#1b4260"],
    [1, "#071423"],
  );
  c.fillRect(0, 0, w, w);
};
function dunes(c: Pen, w: number, from: number) {
  const rnd = dice(6);
  [0, 0.13, 0.27].forEach((d, i) => {
    const y = w * (from + d);
    const edge = bend(
      [0, y + w * 0.04],
      [w * 0.3, y - w * 0.09 * (i % 2 ? 1 : -0.4)],
      [w * 0.6, y + w * 0.07],
      [w, y - w * 0.03],
    );
    c.save();
    trace(c, [...edge, [w, w], [0, w]], true);
    c.clip();
    c.fillStyle = shades(
      c.createLinearGradient(0, y - w * 0.04, 0, y + w * 0.25),
      [0, SAND[2]],
      [0.5, SAND[1]],
      [1, SAND[0]],
    );
    c.fillRect(0, 0, w, w);
    for (let k = 0; k < 40; k++) {
      c.fillStyle = clear(rnd() < 0.5 ? SAND[0] : SAND[2], 0.2);
      speck(c, rnd() * w, y + rnd() * w * 0.3, w * (0.02 + rnd() * 0.05), w * 0.004, -0.06);
    }
    c.restore();
    ink(c, edge, w * 0.005, { seed: i + 3, much: 0.5 });
  });
}
