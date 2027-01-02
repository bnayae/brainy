import { amps, type Board, isRow, isSide, type Leaf, type Tree } from "../logic";

/**
 * Where every part of a circuit lies on a wall, for any circuit that the lesson makes. A loop goes from the plus up the
 * one side, over the top, down the other and back along the cells. Ways side by side lie further out, so that the way
 * of the current can be followed with a finger.
 */
export type At = readonly [x: number, y: number];
export interface Spot {
  part: Leaf;
  at: At;
  /** Which way the part points, in radians: from where it begins to where it ends. */
  turn: number;
  mirror: boolean;
  /** Away from the middle of the loop: there stands what is written beside it. */
  out: At;
  wide: number;
}
export interface Line {
  points: At[];
  /** The part that says how strong the current is here, and whether the line goes with it or against it. */
  of: Flow;
  /** Only a wire that waits to be joined. */
  maybe?: string;
}
/** What the current here is the sum of. */
export type Flow = readonly string[];
export interface Wall {
  wide: number;
  high: number;
  spots: Spot[];
  lines: Line[];
}

const WIDE = { cell: 1.25, lamp: 1.9, switch: 1.7, resistor: 1.8, block: 1.5, wire: 0.5 } as const;
export const wideOf = (p: Leaf): number => {
  if (p.as === "meter") return 1.5;
  if (p.as === "bar") return 2;
  if (p.as === "fuse") return 1.9;
  if (p.as === "maybe") return 1.2;
  if (p.as === "thin") return 1 + 0.75 * (p.long ?? 1);
  // What is written beside a lamp has room before the next wire.
  if (p.kind === "lamp" && p.name) return 2.9;
  if (p.kind === "wire") return p.mark ? 1.1 : WIDE.wire;
  return WIDE[p.kind as keyof typeof WIDE] ?? 1.8;
};
/** How far it reaches out of the loop and into it. */
const reach = (p: Leaf): [out: number, into: number] =>
  p.as === "maybe" ? [0.35, 0.75] : p.kind === "wire" && !p.as && !p.mark ? [0.3, 0.3] : [0.95, 0.95];
const SIDE = 0.55;

interface Size {
  wide: number;
  out: number;
  into: number;
}
function size(t: Tree): Size {
  if (isRow(t)) {
    const all = t.row.map(size);
    return {
      wide: all.reduce((a, s) => a + s.wide, 0),
      out: Math.max(...all.map((s) => s.out)),
      into: Math.max(...all.map((s) => s.into)),
    };
  }
  if (isSide(t)) {
    const all = t.side.map(size);
    const first = all[0] as Size;
    return {
      wide: Math.max(...all.map((s) => s.wide)) + 2 * SIDE,
      out: first.out + all.slice(1).reduce((a, s) => a + s.into + s.out, 0),
      into: first.into,
    };
  }
  const [out, into] = reach(t);
  return { wide: wideOf(t), out, into };
}
/** Whose currents add up to what flows into this. */
const flow = (t: Tree): Flow =>
  isRow(t)
    ? flow(t.row.find((p) => !("as" in p && p.as === "maybe")) as Tree)
    : isSide(t)
      ? t.side.flatMap(flow)
      : [t.id];

type Place = (x: number, y: number) => At;
/** A frame that stands at `from` and looks along `turn`. Out of the loop is to its left. */
const frame =
  (from: At, turn: number): Place =>
  (x, y) => [
    from[0] + x * Math.cos(turn) - y * Math.sin(turn),
    from[1] + x * Math.sin(turn) + y * Math.cos(turn),
  ];

/** `lies`: where it lies in the room that it has, from 0, where the way comes in, to 1. */
function put(
  t: Tree,
  x: number,
  y: number,
  wide: number,
  place: Place,
  turn: number,
  wall: Wall,
  lies = 0.5,
) {
  const own = size(t);
  const gap = (wide - own.wide) * lies;
  const line = (points: At[], of: Flow, maybe?: string) =>
    wall.lines.push({ points, of, ...(maybe && { maybe }) });
  if (gap > 1e-6) line([place(x, y), place(x + gap, y)], flow(t));
  if (wide - own.wide - gap > 1e-6) line([place(x + gap + own.wide, y), place(x + wide, y)], flow(t));
  const at = x + gap;
  if (isRow(t)) {
    let along = at;
    for (const p of t.row) {
      const w = size(p).wide;
      put(p, along, y, w, place, turn, wall);
      along += w;
    }
    return;
  }
  if (isSide(t)) {
    const inner = own.wide - 2 * SIDE;
    let out = y;
    let last: Size | null = null;
    const all = flow(t);
    line([place(at, y), place(at + SIDE, y)], all);
    line([place(at + own.wide - SIDE, y), place(at + own.wide, y)], all);
    for (const p of t.side) {
      const s = size(p);
      if (last) {
        const before = out;
        out -= last.out + s.into;
        const maybe = "as" in p && p.as === "maybe" ? (p.mark as string) : undefined;
        // What goes on to the ways that lie further out.
        const beyond = maybe ? flow(p) : t.side.slice(t.side.indexOf(p)).flatMap(flow);
        line([place(at + SIDE, before), place(at + SIDE, out)], beyond, maybe);
        line([place(at + SIDE + inner, out), place(at + SIDE + inner, before)], beyond, maybe);
        if (maybe) line([place(at + SIDE, out), place(at + SIDE + inner, out)], flow(p), maybe);
      }
      if ("as" in p && p.as === "maybe") spot(p, at + SIDE + inner / 2, out, place, turn, wall);
      else put(p, at + SIDE, out, inner, place, turn, wall);
      last = s;
    }
    return;
  }
  const bare = t.kind === "wire" && !t.as;
  if (bare) line([place(at, y), place(at + own.wide, y)], [t.id]);
  else {
    const half = bodyOf(t) / 2;
    line([place(at, y), place(at + own.wide / 2 - half, y)], [t.id]);
    line([place(at + own.wide / 2 + half, y), place(at + own.wide, y)], [t.id]);
  }
  if (!bare || t.mark) spot(t, at + own.wide / 2, y, place, turn, wall);
}
/** How much of its place the part itself fills. The rest is wire. */
export const bodyOf = (p: Leaf): number =>
  p.as === "meter"
    ? 0.92
    : p.as === "bar"
      ? 1.2
      : p.as === "fuse"
        ? 1.1
        : p.as === "thin"
          ? 0.3 + 0.75 * (p.long ?? 1)
          : p.kind === "cell"
            ? 0.24
            : p.kind === "lamp"
              ? 0.84
              : p.kind === "switch" || p.kind === "block"
                ? 0.9
                : p.kind === "resistor"
                  ? 1.1
                  : 0;

function spot(part: Leaf, x: number, y: number, place: Place, turn: number, wall: Wall) {
  const [at, up] = [place(x, y), place(x, y - 1)];
  wall.spots.push({ part, at, turn, mirror: false, out: [up[0] - at[0], up[1] - at[1]], wide: wideOf(part) });
}

const CORNER = 0.5;
/** More than this along the top, and the parts go round the corners. */
const LONG = 6.4;

export type Laid = { side: number; mirror: boolean };
/** How many of the parts stand on each of the three sides that the cells leave free, and where on it they lie. */
export interface Parted {
  sides: readonly [number, number, number];
  lie?: readonly [number, number, number];
  /** The least that it has along the cells and across from them, without the corners. */
  least?: readonly [number, number];
}
export function lay(board: Board, laid: Laid, parted?: Parted): Wall {
  const items = isRow(board.load) ? [...board.load.row] : [board.load];
  const long = items.reduce((a, t) => a + size(t).wide, 0);
  const sides: Tree[][] = [[], [], []];
  if (parted) {
    let so = 0;
    parted.sides.forEach((n, i) => {
      sides[i] = items.slice(so, so + n);
      so += n;
    });
  } else if (long <= LONG || items.length < 3) sides[1] = items;
  else {
    let so = 0;
    for (const t of items) {
      const w = size(t).wide;
      sides[Math.min(2, Math.floor(((so + w / 2) / long) * 3))]?.push(t);
      so += w;
    }
  }
  const row = (all: Tree[]): Tree => ({ row: all });
  const w = (all: Tree[]) => (all.length ? size(row(all)).wide : 0);
  const [left, top, right] = sides as [Tree[], Tree[], Tree[]];
  const cells: Tree = { row: [...board.cells] };
  const [along, across] = parted?.least ?? [3, 2.2];
  const wide = Math.max(w(top), size(cells).wide, along) + 2 * CORNER;
  const high = Math.max(w(left), w(right), across) + 2 * CORNER;
  const wall: Wall = { wide: 0, high: 0, spots: [], lines: [] };
  const whole = flow(board.load);
  const edge = (all: Tree[], from: At, turn: number, length: number, lies = 0.5) => {
    const place = frame(from, turn);
    wall.lines.push({ points: [place(0, 0), place(CORNER, 0)], of: whole });
    if (all.length) put(row(all), CORNER, 0, length - 2 * CORNER, place, turn, wall, lies);
    else wall.lines.push({ points: [place(CORNER, 0), place(length - CORNER, 0)], of: whole });
    wall.lines.push({ points: [place(length - CORNER, 0), place(length, 0)], of: whole });
  };
  const [a, b, c] = parted?.lie ?? [];
  edge(left, [0, high], -Math.PI / 2, high, a);
  edge(top, [0, 0], 0, wide, b);
  edge(right, [wide, 0], Math.PI / 2, high, c);
  edge([cells], [wide, high], Math.PI, wide);
  return settle(wall, laid);
}

/** Turns the whole of it, and moves it so that it begins at nothing. */
function settle(wall: Wall, { side, mirror }: { side: number; mirror: boolean }): Wall {
  const turn = (side * Math.PI) / 2;
  const [c, s] = [Math.round(Math.cos(turn)), Math.round(Math.sin(turn))];
  const to = ([x, y]: At): At => [(mirror ? -1 : 1) * (x * c - y * s), x * s + y * c];
  const spots = wall.spots.map((p) => ({
    ...p,
    at: to(p.at),
    out: to(p.out),
    turn: mirror ? Math.PI - (p.turn + turn) : p.turn + turn,
    mirror,
  }));
  const lines = wall.lines.map((l) => ({ ...l, points: l.points.map(to) }));
  const all = [
    ...lines.flatMap((l) => l.points),
    ...spots.flatMap((p): At[] => {
      // Room for what is written beside it, which is as wide as it is wherever the part looks to.
      const beside = p.part.kind === "lamp" ? 1.5 : p.part.kind === "wire" ? 1.05 : 1.35;
      return [-1, 1].map(
        (k): At => [
          p.at[0] + (p.part.kind === "lamp" && p.part.name ? k * beside : p.out[0] * beside * k),
          p.at[1] + p.out[1] * 1.05 * k,
        ],
      );
    }),
  ];
  const [x0, y0] = [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1]))];
  const by = ([x, y]: At): At => [x - x0, y - y0];
  return {
    wide: Math.max(...all.map((p) => p[0])) - x0,
    high: Math.max(...all.map((p) => p[1])) - y0,
    spots: spots.map((p) => ({ ...p, at: by(p.at) })),
    lines: lines.map((l) => ({ ...l, points: l.points.map(by) })),
  };
}
/** How strong the current is along a line, and against its direction when it is less than nothing. */
export const along = (l: Line, now: Record<string, number>, turned: ReadonlySet<string>): number =>
  l.of.reduce((a, id) => a + (now[id] ?? 0) * (turned.has(id) ? -1 : 1), 0);
export { amps };

/** Where every line begins on the way around, from the plus on, and how long the whole way is. */
export function begins(wall: Wall): { from: number[]; around: number; at: Map<string, number> } {
  const far = (a: At, b: At) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const ends = (s: Spot): [At, At] => {
    const half = bodyOf(s.part) / 2;
    const [c, d] = [Math.cos(s.turn) * half, Math.sin(s.turn) * half];
    return [
      [s.at[0] - c, s.at[1] - d],
      [s.at[0] + c, s.at[1] + d],
    ];
  };
  const pieces = [
    ...wall.lines.map((l) => l.points),
    ...wall.spots.filter((s) => bodyOf(s.part)).map((s) => ends(s)),
  ];
  // Two that meet are never a hair apart, and two that don't are never so near.
  const known: [At, number][] = [];
  const at = (p: At) => known.find(([q]) => far(p, q) < 0.02)?.[1];
  const first = wall.lines[0]?.points[0];
  if (first) known.push([first, 0]);
  const from = pieces.map(() => -1);
  for (let more = true; more; ) {
    more = false;
    pieces.forEach((points, i) => {
      const [a, b] = [points[0] as At, points.at(-1) as At];
      const start = at(a);
      if ((from[i] ?? 0) >= 0 || start === undefined) return;
      from[i] = start;
      more = true;
      const end = start + points.slice(1).reduce((s, p, k) => s + far(points[k] as At, p), 0);
      if (at(b) === undefined) known.push([b, end]);
    });
  }
  const long = pieces.map((points, i) =>
    points.slice(1).reduce((s, p, k) => s + far(points[k] as At, p), from[i] ?? 0),
  );
  const lines = wall.lines.length;
  return {
    from: from.slice(0, lines).map((v) => Math.max(0, v)),
    around: Math.max(...long),
    at: new Map(
      wall.spots
        .filter((s) => bodyOf(s.part))
        .map((s, i) => [s.part.id, (from[lines + i] ?? 0) + bodyOf(s.part) / 2]),
    ),
  };
}
