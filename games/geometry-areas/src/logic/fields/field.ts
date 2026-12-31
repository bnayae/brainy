import { type Cell, cellsOf, type Part, ring } from "../floor";

/**
 * A ploughed field in whole metres, one bed for each square metre. x goes right and y goes away from the player, both
 * from 0. Something divides it: trees, or roads that a tractor opens.
 */
export interface Field {
  w: number;
  h: number;
  /**
   * Trees grow from both near corners to one point on the far side, so far from the left. What is asked about is the
   * triangle in front of them. At 0 or at `w` there is only one line, from corner to corner, and it is half of the field.
   */
  peak?: number;
  /** A road one bed wide that goes away from the player, in this column. */
  down?: number;
  /** A road one bed wide from side to side, in this row. */
  across?: number;
}
/** One portion of water, enough for a square metre: a whole bed, or two pieces of beds along the trees that make one. */
export type Portion = readonly Cell[];
export type Point = readonly [x: number, y: number];

/** A line of trees divides a rectangle into two equal halves. `to` is the side where it reaches the far end. */
export interface Half extends Part {
  to: "left" | "right";
}
export function halves({ w, h, peak }: Field): Half[] {
  if (peak === undefined) return [];
  const all: Half[] = [
    { x: 0, y: 0, w: peak, h, to: "right" },
    { x: peak, y: 0, w: w - peak, h, to: "left" },
  ];
  return all.filter((p) => p.w > 0);
}
/** Where the trees stand, from the near end to the far one. */
export const trees = (f: Field): { from: Point; to: Point }[] =>
  halves(f).map((p) =>
    p.to === "right" ? { from: [p.x, 0], to: [p.x + p.w, p.h] } : { from: [p.x + p.w, 0], to: [p.x, p.h] },
  );

/** The road's beds. Where two roads cross there is one bed, and it belongs to both. */
export const roads = ({ w, h, down, across }: Field): { down: Cell[]; across: Cell[] } => ({
  down: down === undefined ? [] : cellsOf({ x: down, y: 0, w: 1, h }),
  across: across === undefined ? [] : cellsOf({ x: 0, y: across, w, h: 1 }),
});
const onRoad = (f: Field, [x, y]: Cell) => x === f.down || y === f.across;

/** How a bed lies: in front of the trees, behind them, or with trees over it. */
export type Lies = "front" | "behind" | "both";
export function lies(f: Field, [x, y]: Cell): Lies {
  const p = halves(f).find((q) => x >= q.x && x < q.x + q.w);
  if (!p) return "front";
  // As if the line goes from the near left corner to the far right one.
  const i = p.to === "right" ? x - p.x : p.x + p.w - 1 - x;
  if ((y + 1) * p.w <= i * p.h) return "front";
  return y * p.w >= (i + 1) * p.h ? "behind" : "both";
}

/** Everything that is sown, portion after portion: the whole beds, and then the pieces along the trees, two by two. */
export const sown = (f: Field): Portion[] =>
  f.peak === undefined
    ? cellsOf({ x: 0, y: 0, w: f.w, h: f.h })
        .filter((c) => !onRoad(f, c))
        .map((c) => [c])
    : halves(f).flatMap((p) => side(f, p, "front"));
/** What isn't sown, inside the field: the other side of the trees, or the roads. */
export const bare = (f: Field): Portion[] =>
  f.peak === undefined
    ? cellsOf({ x: 0, y: 0, w: f.w, h: f.h })
        .filter((c) => onRoad(f, c))
        .map((c) => [c])
    : halves(f).flatMap((p) => side(f, p, "behind"));
/**
 * One side of a line of trees. The rectangle turned half around is the same rectangle, so the piece of a bed on one
 * side is what its opposite bed is missing there: together they are always one bed.
 */
export function side(f: Field, p: Half, where: "front" | "behind"): Portion[] {
  const all = cellsOf(p);
  const cut = all.filter((c) => lies(f, c) === "both");
  const pairs = cut.slice(0, cut.length / 2).map(
    ([x, y]): Portion => [
      [x, y],
      [2 * p.x + p.w - 1 - x, p.h - 1 - y],
    ],
  );
  return [...all.filter((c) => lies(f, c) === where).map((c) => [c]), ...pairs];
}
/** How many portions a field needs, which is its area. */
export function area({ w, h, peak, down, across }: Field): number {
  if (peak !== undefined) return (w * h) / 2;
  return (w - (down === undefined ? 0 : 1)) * (h - (across === undefined ? 0 : 1));
}

/** The outline of a bed on one side of the trees, for whoever draws it. A whole bed has four corners. */
export function piece(f: Field, cell: Cell, where: "front" | "behind"): Point[] {
  const [x, y] = cell;
  const bed: Point[] = [
    [x, y],
    [x + 1, y],
    [x + 1, y + 1],
    [x, y + 1],
  ];
  const how = lies(f, cell);
  if (how !== "both") return how === where ? bed : [];
  const p = halves(f).find((q) => x >= q.x && x < q.x + q.w) as Half;
  /** Above 0 in front of the trees, and below it behind them. */
  const at = ([px, py]: Point) =>
    ((p.to === "right" ? px - p.x : p.x + p.w - px) * p.h - py * p.w) * (where === "front" ? 1 : -1);
  return bed.flatMap((a, i) => {
    const b = bed[(i + 1) % 4] as Point;
    const [from, to] = [at(a), at(b)];
    const kept = from >= 0 ? [a] : [];
    if (from * to >= 0) return kept;
    const t = from / (from - to);
    return [...kept, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as Point];
  });
}

/** Where water goes that has no room: over the trees or on the road, and then around the field, ring after ring. */
export function spill(f: Field, n: number): Portion[] {
  const out = bare(f);
  for (let r = 1; out.length < n; r++) out.push(...ring(f, r).map((c) => [c]));
  return out.slice(0, n);
}
