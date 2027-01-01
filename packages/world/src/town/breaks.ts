/**
 * How a sign breaks once someone comes near: only numbers, no pictures and no three.js. Everything is in metres and
 * seconds, in the sign's own place: x goes along the board, y up, and z out to whoever reads it.
 */
type Point = [x: number, y: number, z: number];

/** The middle of the board when it is in one piece. */
const MIDDLE = [0, 3.77] as const;
/** The halves as they hang in the file: where their middle is, and how far each of them leans. Left and right. */
const HALVES = [
  { x: -0.2924, y: 3.569, lean: -0.1 },
  { x: 0.3784, y: 3.9732, lean: 0.08 },
] as const;

/** From how near it breaks, and how far beside the middle of the picture it may be then, where the edges are 1. */
export const NEAR = 8.5;
export const SEEN = 0.8;
/** One sees that it is cracked before it breaks. 1 is all the way open. */
export const CRACK = 0.1;
/** It gives a few small jolts, and then it breaks. */
const SNAP = 0.42;
/** The first piece of it is on the ground. */
export const LANDS = SNAP + 0.9;
/** All of it lies still. */
export const REST = 3.2;

/** How far the board is open: first it only shakes, then it breaks, goes a little too far and swings back. */
export function open(t: number): number {
  if (t <= 0) return CRACK;
  if (t >= REST) return 1;
  if (t < SNAP) return CRACK + 0.05 * (t / SNAP) + 0.035 * Math.sin(t * 62) * (t / SNAP);
  const on = t - SNAP;
  const from = 1 - CRACK - 0.05;
  return 1 - from * Math.exp(-on * 6.5) * Math.cos(on * 13) * (1 - Math.max(0, on - 2) / (REST - SNAP - 2));
}
/** Where a point of one half of the board is when it is so far open. In the file it is open all the way. */
export function opened(half: 0 | 1, x: number, y: number, much: number): [x: number, y: number] {
  const h = HALVES[half];
  const a = -h.lean * (1 - much);
  const [c, s, u, v] = [Math.cos(a), Math.sin(a), x - h.x, y - h.y];
  return [
    h.x + (MIDDLE[0] - h.x) * (1 - much) + u * c - v * s,
    h.y + (MIDDLE[1] - h.y) * (1 - much) + u * s + v * c,
  ];
}

// ---- The pieces: one square that is cut from its middle into equal triangles, like the squares in the paving

/** Half a side of the square, and how thick it is. */
export const HALF = 0.46;
export const THICK = 0.07;
export const COUNT = 8;
/** The three corners of each piece around its own middle, and where that middle is in the square. */
export const pieces = Array.from({ length: COUNT }, (_, i) => {
  const ring = (k: number): [number, number] => {
    const a = (k * Math.PI) / 4;
    const far = k % 2 ? HALF * Math.SQRT2 : HALF;
    return [Math.cos(a) * far, Math.sin(a) * far];
  };
  const [a, b] = [ring(i), ring(i + 1)];
  const at: [number, number] = [(a[0] + b[0]) / 3, (a[1] + b[1]) / 3];
  const corners = [[0, 0] as const, a, b].map(([x, y]): [number, number] => [x - at[0], y - at[1]]);
  return { at, corners };
});
/** Where each of them ends on the ground, which way it lies there, how often it turns over, and when it lets go. */
const ENDS: readonly [x: number, z: number, yaw: number, over: number, later: number][] = [
  [1.18, 0.92, 0.5, 1, 0.1],
  [0.56, 1.62, -0.7, 2, 0.02],
  [-0.08, 0.98, 2.2, 1, 0.14],
  [-0.66, 1.74, 1.1, 2, 0.05],
  [-1.28, 1.06, -0.4, 1, 0.09],
  [-0.62, 0.6, -2, 1, 0],
  [0.06, 2.06, 2.9, 2, 0.06],
  [0.6, 0.58, -1.2, 1, 0.03],
];
const G = 9.8;
/** How much of its speed a piece keeps each time it hits the ground. It is heavy, so that isn't much. */
const KEEPS = [0.26, 0.4];

export interface Lies {
  at: Point;
  /** Turned around the upright line, and then how far it leans over: 0 stands in the board, and a quarter lies flat. */
  yaw: number;
  tip: number;
}
/** A point of a piece, where the piece is. `u` and `v` lie in its face, and `w` goes through it. */
export function put({ at, yaw, tip }: Lies, u: number, v: number, w: number): Point {
  const y = v * Math.cos(tip) - w * Math.sin(tip);
  const z = v * Math.sin(tip) + w * Math.cos(tip);
  return [
    at[0] + u * Math.cos(yaw) + z * Math.sin(yaw),
    at[1] + y,
    at[2] - u * Math.sin(yaw) + z * Math.cos(yaw),
  ];
}
/** How far its lowest corner is under its middle. */
function under(i: number, tip: number): number {
  const lie: Lies = { at: [0, 0, 0], yaw: 0, tip };
  return -Math.min(
    ...(pieces[i]?.corners ?? []).flatMap(([u, v]) =>
      [-THICK / 2, THICK / 2].map((w) => put(lie, u, v, w)[1]),
    ),
  );
}
/** Where a piece is, so long after the sign began to break. Its lowest corner falls and bounces as a stone does. */
export function piece(i: number, t: number): Lies {
  const { at } = pieces[i] as (typeof pieces)[number];
  const [x, z, turned, over, later] = ENDS[i] as (typeof ENDS)[number];
  const flat = -Math.PI / 2 - over * Math.PI;
  const high = MIDDLE[1] + at[1] - under(i, 0);
  let on = t - SNAP - later;
  const mix = (way: number, tip: number, low: number): Lies => ({
    at: [at[0] + (x - at[0]) * way, low + under(i, tip), z * way],
    yaw: turned * way,
    tip,
  });
  if (on <= 0) return mix(0, 0, high);
  const falls = Math.sqrt((2 * high) / G);
  // It comes down on an edge, tips over, and lies.
  const tips = [flat + 0.55, flat + 0.1, flat];
  const ways = [0.74, 0.95, 1];
  if (on < falls) {
    const k = on / falls;
    return mix(k * 0.74, k * (flat + 0.55), high - (G * on * on) / 2);
  }
  on -= falls;
  let fast = G * falls;
  for (const [n, keeps] of KEEPS.entries()) {
    fast *= keeps;
    const long = (2 * fast) / G;
    if (on < long) {
      const k = on / long;
      const from = (a: readonly number[]) => (a[n] ?? 0) + ((a[n + 1] ?? 0) - (a[n] ?? 0)) * k;
      return mix(from(ways), from(tips), fast * on - (G * on * on) / 2);
    }
    on -= long;
  }
  return mix(1, flat, 0);
}

// ---- What the shape in the file is made of

/** What a point of the sign belongs to: a half of the board, or something that isn't there any more. */
export interface Belongs {
  half: 0 | 1;
  /** How much it goes along with its half: a post stands in its stone, and only its upper end moves. */
  goes: number;
}
/**
 * Which half each point is of. The small boxes that hung in the air under the sign reach neither side of it: null.
 */
export function belong(xyz: ArrayLike<number>, index: ArrayLike<number>): (Belongs | null)[] {
  const count = xyz.length / 3;
  const name = (v: number) => [0, 1, 2].map((k) => (xyz[v * 3 + k] ?? 0).toFixed(3)).join();
  // Points in the same spot are one, and what hangs together by its triangles is one thing.
  const first = new Map<string, number>();
  const up = Array.from({ length: count }, (_, v) => {
    const k = name(v);
    if (!first.has(k)) first.set(k, v);
    return first.get(k) as number;
  });
  const top = (v: number): number => {
    let at = v;
    while (up[at] !== at) at = up[at] as number;
    return at;
  };
  for (let t = 0; t < index.length; t += 3)
    for (const k of [1, 2]) up[top(index[t + k] as number)] = top(index[t] as number);
  const sizes = new Map<number, { x0: number; x1: number; y0: number; y1: number }>();
  for (let v = 0; v < count; v++) {
    const [x, y] = [xyz[v * 3] ?? 0, xyz[v * 3 + 1] ?? 0];
    const s = sizes.get(top(v)) ?? { x0: x, x1: x, y0: y, y1: y };
    sizes.set(top(v), {
      x0: Math.min(s.x0, x),
      x1: Math.max(s.x1, x),
      y0: Math.min(s.y0, y),
      y1: Math.max(s.y1, y),
    });
  }
  return Array.from({ length: count }, (_, v) => {
    const { x0, x1, y0, y1 } = sizes.get(top(v)) as { x0: number; x1: number; y0: number; y1: number };
    if (x0 > -1 && x1 < 1) return null;
    const post = x1 - x0 < 1;
    const low = y1 < 1;
    const y = xyz[v * 3 + 1] ?? 0;
    return { half: x0 < -1 ? 0 : 1, goes: low ? 0 : post ? (y - y0) / (y1 - y0) : 1 };
  });
}
