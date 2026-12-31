export type Point = [x: number, y: number];
export type Triangle = [Point, Point, Point];
export type Angles = [a: number, b: number, c: number];
export type Kind = "right" | "obtuse" | "acute";

const rad = (d: number) => (d * Math.PI) / 180;

/** The kind follows from the largest angle alone. */
export function kindOf(angles: readonly number[]): Kind {
  const big = Math.max(...angles);
  return Math.abs(big - 90) < 1e-6 ? "right" : big > 90 ? "obtuse" : "acute";
}

/** A largest angle that isn't 90 is this far from it at least, so that one look is enough to tell. */
export const OBTUSE_FROM = 120;
export const ACUTE_TO = 70;
export function clear(angles: readonly number[]): boolean {
  const big = Math.max(...angles);
  return kindOf(angles) === "right" || big >= OBTUSE_FROM || big <= ACUTE_TO;
}

/** A triangle on its base: the first two angles stand on the ground, left and right. y goes up. */
export function onBase([a, b]: Angles, width: number): Triangle {
  const up = 1 / Math.tan(rad(a)) + 1 / Math.tan(rad(b));
  const high = width / up;
  return [
    [-width / 2, 0],
    [width / 2, 0],
    [-width / 2 + high / Math.tan(rad(a)), high],
  ];
}
/** How high a roof of this shape is. */
export const height = (angles: Angles, width: number) => onBase(angles, width)[2][1];

/** The same triangle turned by `turn` degrees, as wide or as high as `size`, standing on its lowest corner. */
export function turned(angles: Angles, turn: number, size: number): Triangle {
  const c = Math.cos(rad(turn));
  const s = Math.sin(rad(turn));
  const p = onBase(angles, 1).map(([x, y]) => [x * c - y * s, x * s + y * c] as Point);
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = size / Math.max(x1 - x0, y1 - y0);
  return p.map(([x, y]) => [(x - (x0 + x1) / 2) * k, (y - y0) * k]) as Triangle;
}

/** The angle at each corner, from the points themselves. */
export function measure(t: Triangle): Angles {
  return t.map((p, i) => {
    const a = t[(i + 1) % 3] as Point;
    const b = t[(i + 2) % 3] as Point;
    const turn = Math.atan2(a[1] - p[1], a[0] - p[0]) - Math.atan2(b[1] - p[1], b[0] - p[0]);
    const d = Math.abs((turn * 180) / Math.PI) % 360;
    return d > 180 ? 360 - d : d;
  }) as Angles;
}

export interface Corner {
  at: Point;
  /** The directions of its two sides, in radians, so that going from `from` by `sweep` crosses the triangle. */
  from: number;
  sweep: number;
  /** The shorter of its two sides. */
  side: number;
  degrees: number;
  /** How far it is from the side across from it. */
  room: number;
}
/** The corner with the largest angle: the only one that has to be checked. */
export function largest(t: Triangle): Corner {
  const m = measure(t);
  return cornerOf(t, m.indexOf(Math.max(...m)));
}
export function cornerOf(t: Triangle, i: number): Corner {
  const m = measure(t);
  const at = t[i] as Point;
  const a = t[(i + 1) % 3] as Point;
  const b = t[(i + 2) % 3] as Point;
  const u = Math.atan2(a[1] - at[1], a[0] - at[0]);
  const v = Math.atan2(b[1] - at[1], b[0] - at[0]);
  const sweep = Math.atan2(Math.sin(v - u), Math.cos(v - u));
  return {
    at,
    from: u,
    sweep,
    side: Math.min(Math.hypot(a[0] - at[0], a[1] - at[1]), Math.hypot(b[0] - at[0], b[1] - at[1])),
    degrees: m[i] as number,
    room:
      Math.abs((b[0] - a[0]) * (at[1] - a[1]) - (b[1] - a[1]) * (at[0] - a[0])) /
      Math.hypot(b[0] - a[0], b[1] - a[1]),
  };
}
