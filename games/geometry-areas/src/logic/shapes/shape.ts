import { type Cell, type Floor, isOn, ring, type Side } from "../floor";

/**
 * A shape with a near side of `w` and a far side of `top` metres that lie `h` metres apart. The far one begins `lean` metres
 * to the right of the near one. A triangle has no far side. In a parallelogram both are the same, and only there `lean`
 * may be below 0, to the left.
 */
export interface Shape {
  w: number;
  h: number;
  top: number;
  lean: number;
}
export const kinds = ["half", "slant", "triangle", "trapezoid"] as const;
/** half: a triangle with a right angle. slant: a parallelogram. */
export type ShapeKind = (typeof kinds)[number];
export const kindOf = ({ w, top, lean }: Shape): ShapeKind =>
  top === w ? "slant" : top ? "trapezoid" : lean === 0 || lean === w ? "half" : "triangle";

/** Both sides together. A twin that stands on its head beside it makes one long side of them. */
export const both = ({ w, top }: Shape) => w + top;
export const area = (s: Shape) => (both(s) * s.h) / 2;
/** What the shape and its twin fill together: the rectangle, or the parallelogram. */
export const twice = (s: Shape) => both(s) * s.h;

/** A corner on the floor. Unlike a tile it is a point. */
export type Dot = Cell;
/** What moves to make a shape that one knows: a twin that turns around a point, or a part of it that slides. */
export interface Piece {
  dots: Dot[];
  /** The line that it begins at. */
  edge: { from: Dot; to: Dot };
  /** The middle of the side that the twin turns around, by half a turn. */
  turn?: Dot;
  /** How far the part slides, and what stays where it was. */
  slide?: Dot;
  rest?: Dot[];
}
/** The shape on a floor that also has room for what moves. */
export interface Laid {
  floor: Floor;
  dots: Dot[];
  piece: Piece;
  /** The height, from the near side to the far one. */
  height: { from: Dot; to: Dot };
}
const known = new WeakMap<Shape, Laid>();
export function laid(s: Shape): Laid {
  const have = known.get(s) ?? lay(s);
  known.set(s, have);
  return have;
}
function lay(s: Shape): Laid {
  const { w, h, top, lean } = s;
  const kind = kindOf(s);
  // The twin of a triangle goes to the side where it needs less room.
  const left = !top && lean > w / 2;
  const from = left ? w - lean : Math.max(0, -lean);
  const dots: Dot[] = [
    [from, 0],
    [from + w, 0],
    ...(top ? [[from + lean + top, h] as const] : []),
    [from + lean, h],
  ];
  const [a, b] = dots as [Dot, Dot];
  const [c, d] = [dots.at(-2), dots.at(-1)] as [Dot, Dot];
  const up = (x: number) => ({ from: [x, 0] as Dot, to: [x, h] as Dot });
  if (kind === "slant") {
    // The triangle at the end that hangs over goes to the other end.
    const right = lean > 0;
    const height = up(right ? d[0] : c[0]);
    return {
      floor: { w: w + Math.abs(lean), h },
      dots,
      piece: right
        ? { dots: [a, [d[0], 0], d], edge: height, slide: [w, 0], rest: [[d[0], 0], b, c, d] }
        : { dots: [[c[0], 0], b, c], edge: height, slide: [-w, 0], rest: [a, [c[0], 0], c, d] },
      height,
    };
  }
  const far: [Dot, Dot] = left ? [a, d] : [b, top ? c : d];
  const turn: Dot = [(far[0][0] + far[1][0]) / 2, h / 2];
  const piece: Piece = { dots, edge: { from: far[0], to: far[1] }, turn };
  return {
    floor: { w: Math.max(...[...dots, ...moved(piece)].map((p) => p[0])), h },
    dots,
    piece,
    // From the far side down, or along the side that stands straight.
    height: up(top && lean + top === w ? b[0] : d[0]),
  };
}
/** The height is one of the sides, and has no line of its own. */
export const upright = ({ w, top, lean }: Shape) => lean === 0 || lean + top === w;

/** How far from the near side so much light reaches, when it fills the shape from there. */
export function reach(s: Shape, n: number): number {
  const { w, h, top } = s;
  if (n >= area(s)) return h;
  const grow = (top - w) / (2 * h);
  return grow ? (-w + Math.sqrt(w * w + 4 * grow * n)) / (2 * grow) : n / w;
}
/** The tiles that a shape lies on, also those that it covers only a part of: row after row, away from the player. */
export function touched(dots: readonly Dot[], till = Number.POSITIVE_INFINITY): Cell[] {
  const h = Math.max(...dots.map((d) => d[1]));
  const out: Cell[] = [];
  for (let y = 0; y < Math.min(h, till); y++) {
    const xs = [...across(dots, y + 0.001), ...across(dots, Math.min(h, till, y + 1) - 0.001)];
    for (let x = Math.floor(Math.min(...xs) + 0.01); x < Math.max(...xs) - 0.01; x++) out.push([x, y]);
  }
  return out;
}
/** Where a line across the floor meets the sides. */
const across = (dots: readonly Dot[], y: number) =>
  dots.flatMap(([ax, ay], i) => {
    const [bx, by] = dots[(i + 1) % dots.length] as Dot;
    return ay > y === by > y ? [] : [ax + ((bx - ax) * (y - ay)) / (by - ay)];
  });
/** Where a point is after half a turn, or after it slid. */
export const moved = ({ dots, turn, slide }: Piece): Dot[] =>
  dots.map(([x, y]) =>
    turn ? [2 * turn[0] - x, 2 * turn[1] - y] : [x + (slide?.[0] ?? 0), y + (slide?.[1] ?? 0)],
  );

/** The length of a side that leans, when it is a whole number. */
const whole = ([ax, ay]: Dot, [bx, by]: Dot) => {
  const n = Math.hypot(ax - bx, ay - by);
  return Math.abs(n - Math.round(n)) < 1e-9 ? Math.round(n) : null;
};
/** The leaning sides whose length can be written. One doesn't need them. */
export function leaning(s: Shape): Side[] {
  const { dots } = laid(s);
  const [a, b, c, d] = [dots[0], dots[1], dots.at(-2), dots.at(-1)] as [Dot, Dot, Dot, Dot];
  return [
    { from: a, to: d, face: "left" as const },
    { from: b, to: s.top ? c : d, face: "right" as const },
  ].flatMap((side) => {
    const long = side.from[0] === side.to[0] ? null : whole(side.from, side.to);
    return long ? [{ ...side, long }] : [];
  });
}
/** The lengths that are written: both sides that lie along each other, the height, and with `all` also what isn't needed. */
export function written(s: Shape, all: boolean): Side[] {
  const { dots, height } = laid(s);
  const [a, b, c, d] = [dots[0], dots[1], dots.at(-2), dots.at(-1)] as [Dot, Dot, Dot, Dot];
  const kind = kindOf(s);
  // Inside, the number stands where there is more room for it.
  const [x, middle] = [height.from[0], (a[0] + b[0]) / 2];
  const face = upright(s) ? (s.lean === 0 ? "left" : "right") : x <= middle ? "right" : "left";
  return [
    { from: a, to: b, long: s.w, face: "near" },
    ...(kind === "trapezoid" ? [{ from: d, to: c, long: s.top, face: "far" } as const] : []),
    { ...height, long: s.h, face },
    ...(all ? leaning(s) : []),
  ];
}
/** Where light goes that has no room: around the floor, starting in front of the player. */
export function outside(s: Shape, n: number): Cell[] {
  const { floor } = laid(s);
  const out: Cell[] = [];
  for (let r = 1; out.length < n; r++) out.push(...ring(floor, r).filter(([x, y]) => !isOn(floor, x, y)));
  return out.slice(0, n);
}
