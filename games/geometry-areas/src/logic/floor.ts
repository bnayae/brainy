/**
 * A floor in whole metres, one tile for each square metre. x goes right and y goes away from the player, both from 0.
 * With `cut`, a far corner of it is missing, so it has the shape of the letter ר or its mirror.
 */
export interface Floor {
  w: number;
  h: number;
  cut?: { w: number; h: number; side: "left" | "right" };
}
/** A tile, by its near left corner. Next to the floor there are tiles too, below 0 and past its sides. */
export type Cell = readonly [x: number, y: number];
/** A rectangle inside a floor. */
export interface Part {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** How a floor with a missing corner is divided: by a line that goes on towards the player, or to the side. */
export type Split = "down" | "across";
/** One side of the outline, with its length. `face` is where the outside of the floor is. */
export interface Side {
  from: Cell;
  to: Cell;
  long: number;
  face: "near" | "far" | "left" | "right";
}

const boxed = (p: Part): Cell[] =>
  Array.from({ length: p.h }, (_, y) =>
    Array.from({ length: p.w }, (_, x): Cell => [p.x + x, p.y + y]),
  ).flat();
/** The missing corner as a rectangle. */
export const missing = ({ w, h, cut }: Floor): Part | null =>
  cut ? { x: cut.side === "left" ? 0 : w - cut.w, y: h - cut.h, w: cut.w, h: cut.h } : null;
const within = (p: Part | null, x: number, y: number) =>
  !!p && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
export const isOn = (f: Floor, x: number, y: number) =>
  within({ x: 0, y: 0, w: f.w, h: f.h }, x, y) && !within(missing(f), x, y);

/** Every tile in the order that the light fills them: row after row, away from the player. */
export const cells = (f: Floor): Cell[] =>
  boxed({ x: 0, y: 0, w: f.w, h: f.h }).filter(([x, y]) => isOn(f, x, y));
export const area = ({ w, h, cut }: Floor) => w * h - (cut ? cut.w * cut.h : 0);
/** Cutting a corner off doesn't change the way around. */
export const around = ({ w, h }: Floor) => 2 * (w + h);

/** A side that is longer than this is divided here, because times ten is easy. */
export const TEN = 10;
/**
 * The two rectangles of a floor. With a missing corner both ways of dividing are right. A long rectangle has one way:
 * ten columns, and the rest of them.
 */
export function parts(f: Floor, split: Split): [Part, Part] | null {
  const m = missing(f);
  if (!m)
    return f.w > TEN && split === "down"
      ? [
          { x: 0, y: 0, w: TEN, h: f.h },
          { x: TEN, y: 0, w: f.w - TEN, h: f.h },
        ]
      : null;
  const left = m.x === 0;
  const rest = f.w - m.w;
  return split === "down"
    ? [
        { x: left ? m.w : 0, y: 0, w: rest, h: f.h },
        { x: m.x, y: 0, w: m.w, h: m.y },
      ]
    : [
        { x: 0, y: 0, w: f.w, h: m.y },
        { x: left ? m.w : 0, y: m.y, w: rest, h: m.h },
      ];
}
export const cellsOf = boxed;

/** Where light goes that has no room on the floor: first to the missing corner, and then around, ring after ring. */
export function spill(f: Floor, n: number): Cell[] {
  const m = missing(f);
  const out: Cell[] = m ? boxed(m) : [];
  for (let r = 1; out.length < n; r++) out.push(...ring(f, r));
  return out.slice(0, n);
}
/** The tiles around the floor, `r` tiles away from it, starting in front of the player. */
export function ring({ w, h }: Floor, r: number): Cell[] {
  const [x0, x1, y0, y1] = [-r, w - 1 + r, -r, h - 1 + r];
  const line = (n: number, at: (i: number) => Cell) => Array.from({ length: n }, (_, i) => at(i));
  return [
    ...line(x1 - x0, (i) => [x0 + i, y0]),
    ...line(y1 - y0, (i) => [x1, y0 + i]),
    ...line(x1 - x0, (i) => [x1 - i, y1]),
    ...line(y1 - y0, (i) => [x0, y1 - i]),
  ];
}

/** The outline, side after side. */
export function sides(f: Floor): Side[] {
  const { w, h } = f;
  const m = missing(f);
  const side = (from: Cell, to: Cell, face: Side["face"]): Side => ({
    from,
    to,
    face,
    long: Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]),
  });
  if (!m)
    return [
      side([0, 0], [w, 0], "near"),
      side([w, 0], [w, h], "right"),
      side([0, h], [w, h], "far"),
      side([0, 0], [0, h], "left"),
    ];
  if (m.x === 0)
    return [
      side([0, 0], [w, 0], "near"),
      side([w, 0], [w, h], "right"),
      side([m.w, h], [w, h], "far"),
      side([m.w, m.y], [m.w, h], "left"),
      side([0, m.y], [m.w, m.y], "far"),
      side([0, 0], [0, m.y], "left"),
    ];
  return [
    side([0, 0], [w, 0], "near"),
    side([w, 0], [w, m.y], "right"),
    side([m.x, m.y], [w, m.y], "far"),
    side([m.x, m.y], [m.x, h], "right"),
    side([0, h], [m.x, h], "far"),
    side([0, 0], [0, h], "left"),
  ];
}
/** The sides whose length is written. A rectangle needs only two of them. */
export const written = (f: Floor): Side[] =>
  f.cut ? sides(f) : sides(f).filter((s) => s.face === "near" || s.face === "left");

/** How many times one turns the watch for a number: tens up, and then ones up or down. It ends at 99. */
export const turnsFor = (n: number) => {
  const [tens, ones] = [Math.floor(n / 10), n % 10];
  return Math.min(tens + ones, tens + 1 + (tens === 9 ? 9 : 10) - ones);
};
