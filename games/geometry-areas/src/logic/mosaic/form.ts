import type { Side } from "../floor";
import type { Mark } from "../marks";

/** A point of the drawing: x to the right, and y away from the player. */
export type Dot = readonly [x: number, y: number];
/** A shape between two level lines. Both sides go from left to right, and a triangle has only a point on the far one. */
export interface Form {
  /** The longer one of the two sides. It may be above the other, and then the shape stands on its point. */
  base: readonly [Dot, Dot];
  far: readonly [Dot] | readonly [Dot, Dot];
}
export type FormKind = "slant" | "triangle" | "trapezoid";

export const wide = ({ base: [a, b] }: Form) => b[0] - a[0];
export const top = ({ far: [a, b] }: Form) => (b ? b[0] - a[0] : 0);
export const high = ({ base: [a], far: [c] }: Form) => Math.abs(c[1] - a[1]);
export const kindOf = (f: Form): FormKind =>
  top(f) === wide(f) ? "slant" : top(f) ? "trapezoid" : "triangle";
export const area = (f: Form) => ((wide(f) + top(f)) * high(f)) / 2;
/** Its corners, one after another around it. */
export const dotsOf = ({ base: [a, b], far: [c, d] }: Form): Dot[] => (d ? [a, b, d, c] : [a, b, c]);
/** The base is above, so the shape stands on its point. */
export const hangs = ({ base: [a], far: [c] }: Form) => c[1] < a[1];

/** What moves until there is a rectangle: a twin turns around a point, and then every row slides until all of it is upright. */
export interface Moves {
  /** The middle of the side where the twin touches. */
  turn?: Dot;
  /** How far the rows slide for every metre from the base. */
  lean: number;
  /** The line that doesn't slide. */
  level: number;
  steps: number;
}
export function movesOf(f: Form): Moves {
  const { base, far } = f;
  const [a, b] = base;
  const [c, d = c] = far;
  const up = c[1] - a[1];
  const level = a[1];
  if (kindOf(f) === "slant") return { lean: (c[0] - a[0]) / up, level, steps: 1 };
  // The twin touches one of the two sides that lean. It is the one that makes the parallelogram that leans less.
  const right = Math.abs(c[0] - a[0]) <= Math.abs(d[0] - b[0]);
  const [p, q] = right ? [b, d] : [a, c];
  return {
    turn: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
    lean: ((right ? c[0] - a[0] : d[0] - b[0]) || 0) / up,
    level,
    steps: 2,
  };
}
const round = (n: number) => Math.round(n * 1e6) / 1e6;
/** The shape and its twin after so many steps, also in the middle of one. */
export function placed(dots: readonly Dot[], m: Moves, step: number): { own: Dot[]; twin: Dot[] | null } {
  const slid = Math.min(1, Math.max(0, step - (m.steps - 1)));
  const slide = ([x, y]: Dot): Dot => [round(x - m.lean * (y - m.level) * slid), y];
  const { turn } = m;
  if (!turn) return { own: dots.map(slide), twin: null };
  const angle = Math.PI * Math.min(1, step);
  const [s, k] = [Math.sin(angle), Math.cos(angle)];
  const go = ([x, y]: Dot): Dot => {
    const [u, v] = [x - turn[0], y - turn[1]];
    return [round(turn[0] + u * k - v * s), round(turn[1] + u * s + v * k)];
  };
  return { own: dots.map(slide), twin: step > 0 ? dots.map((p) => slide(go(p))) : null };
}

/** The height: inside when there is room, and else beside it, with the base drawn out until there. */
export interface Height {
  from: Dot;
  to: Dot;
  /** The base goes on from its end until under the point. */
  on?: readonly [Dot, Dot];
  /** The side where the number has room. */
  face: "left" | "right";
}
export function heightOf(f: Form): Height {
  const [a, b] = f.base;
  const [c, d = c] = f.far;
  const [from, to] = [Math.max(a[0], c[0]), Math.min(b[0], d[0])];
  const line = (x: number) => ({ from: [x, a[1]] as Dot, to: [x, c[1]] as Dot });
  if (from <= to) {
    const x = Math.floor((from + to) / 2);
    return { ...line(x), face: "right" };
  }
  const left = d[0] < a[0];
  const [x, end] = left ? [d[0], a] : [c[0], b];
  return { ...line(x), on: [end, [x, a[1]]], face: left ? "left" : "right" };
}
/** The lengths that are written. Of two shapes that share a side it is written once. */
export function lengthsOf(f: Form): Side[] {
  const { from, to, face } = heightOf(f);
  const [c, d] = f.far;
  const [near, away] = hangs(f) ? (["far", "near"] as const) : (["near", "far"] as const);
  return [
    { from: f.base[0], to: f.base[1], long: wide(f), face: near },
    ...(d && kindOf(f) === "trapezoid" ? [{ from: c, to: d, long: top(f), face: away }] : []),
    { from, to, long: high(f), face },
  ];
}
/** A line on the ground for each number of a way to calculate. */
export function marksOf(f: Form) {
  const { from, to } = heightOf(f);
  const [near, away] = hangs(f) ? (["far", "near"] as const) : (["near", "far"] as const);
  const [c, d] = f.far;
  const line = (from: Dot, to: Dot, side?: Mark["side"]): Mark => ({ lines: [{ from, to }], side });
  return {
    base: line(f.base[0], f.base[1], near),
    far: d ? line(c, d, away) : null,
    height: line(from, to),
  };
}

/** Whether a point is inside. */
export function holds(dots: readonly Dot[], x: number, y: number): boolean {
  let inside = false;
  dots.forEach(([ax, ay], i) => {
    const [bx, by] = dots[(i + 1) % dots.length] as Dot;
    if (ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
  });
  return inside;
}
/** How far a point is from the sides. */
export const away = (dots: readonly Dot[], x: number, y: number) =>
  Math.min(
    ...dots.map(([ax, ay], i) => {
      const [bx, by] = dots[(i + 1) % dots.length] as Dot;
      const [ux, uy] = [bx - ax, by - ay];
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)));
      return Math.hypot(x - ax - t * ux, y - ay - t * uy);
    }),
  );
const STEP = 0.25;
function grid(dots: readonly Dot[], out: number): Dot[] {
  const [xs, ys] = [dots.map((d) => d[0]), dots.map((d) => d[1])];
  const all: Dot[] = [];
  for (let y = Math.min(...ys) - out + STEP / 2; y < Math.max(...ys) + out; y += STEP)
    for (let x = Math.min(...xs) - out + STEP / 2; x < Math.max(...xs) + out; x += STEP) all.push([x, y]);
  return all;
}
/** So many points inside, from the near side to the far one: where the light falls. */
export function inside(dots: readonly Dot[], n: number): Dot[] {
  const all = grid(dots, 0).filter(([x, y]) => holds(dots, x, y));
  return Array.from({ length: n }, (_, i) => all[Math.floor(((i + 0.5) / n) * all.length)] as Dot);
}
/** So many points around it, the closest first. */
export function around(dots: readonly Dot[], n: number): Dot[] {
  const all = grid(dots, 1.6)
    .filter(([x, y]) => !holds(dots, x, y))
    .map((p) => ({ p, far: away(dots, p[0], p[1]) }))
    .filter(({ far }) => far > 0.25)
    .sort((a, b) => Math.floor(a.far * 2) - Math.floor(b.far * 2) || a.p[0] - b.p[0] || a.p[1] - b.p[1]);
  // Spread along the ring, and not all of them at one end of it.
  const few = all.slice(0, Math.max(n, Math.ceil(all.length / 3)));
  return Array.from(
    { length: Math.min(n, few.length) },
    (_, i) => (few[Math.floor((i / n) * few.length)] as { p: Dot }).p,
  );
}
