import { type Plan, type PlanPart, ROOM } from "@brainy/world/electric";
import {
  type Board,
  type Exercise,
  isRow,
  LETTERS,
  type Leaf,
  leaves,
  run,
  STAGES,
  say,
  type Tree,
} from "../logic";
import { along, begins, bodyOf, type Laid, lay, type Parted, type Spot, type Wall, wideOf } from "./wall";

/** In metres: how wide and how high the place for a circuit on the wall is, and the biggest that a unit of it may be. */
const [WIDE, HIGH] = [Math.min(4.5, ROOM.from - ROOM.to), ROOM.high - ROOM.low];
const MOST = 0.84;
/** One that is nearly as big as the biggest will do. Then chance says how it lies, so that the wall isn't always the same. */
const NEARLY = 0.9;
/** A current that is seen, in amps, and one with which a wire glows. */
const FLOWS = 1e-3;
const HOT = 30;

/** The ways to part so many things among three sides, in their order. */
const parts = (n: number) =>
  Array.from({ length: n + 1 }, (_, a) =>
    Array.from({ length: n + 1 - a }, (_, b): Parted => ({ sides: [a, b, n - a - b] })),
  ).flat();
const sizeOf = (w: Wall) => Math.min(MOST, WIDE / w.wide, HIGH / w.high);
/** The lamp hangs above, so that its two wires go to the street lamp and cross nothing. */
const reaches = (w: Wall, hangs: boolean) => {
  const lamp = w.spots.find((s) => s.part.kind === "lamp");
  return !hangs || !lamp || lamp.out[1] < -0.5;
};

/** As big as the wall lets it be (`hangs`: with its lamp above), and laid as the exercise says among those that are nearly as big. */
export function fits(
  board: Board,
  laid: Laid,
  hangs = true,
): { wall: Wall; parted: Parted; laid: Laid; size: number } {
  const n = isRow(board.load) ? board.load.row.length : 1;
  const all = parts(n).flatMap((parted) =>
    [0, 1, 2, 3].flatMap((side) =>
      [false, true].flatMap((mirror) => {
        const way = { side, mirror };
        const wall = lay(board, way, parted);
        return reaches(wall, hangs) ? [{ wall, parted, laid: way, size: sizeOf(wall) }] : [];
      }),
    ),
  );
  const best = Math.max(...all.map((a) => a.size));
  const good = all.filter((a) => a.size >= best * NEARLY);
  const own = good.filter((a) => a.laid.side === laid.side && a.laid.mirror === laid.mirror);
  const from = own.length ? own : good;
  return from[(laid.side * 2 + Number(laid.mirror)) % from.length] as (typeof all)[number];
}

const signOf = (p: Leaf): PlanPart["sign"] =>
  p.as ??
  (p.kind === "cell"
    ? "battery"
    : p.kind === "lamp" || p.kind === "switch" || p.kind === "resistor"
      ? p.kind
      : p.kind === "block"
        ? "gap"
        : "mark");

/** What the circuit says of itself, written beside the part. */
const nameOf = (p: Leaf, volts?: boolean): string | undefined =>
  p.kind === "cell"
    ? (p.name ?? (volts ? `${p.volts}V` : undefined))
    : p.as === "fuse"
      ? p.name && (p.name === "?" ? "?" : `${p.name}A`)
      : p.kind === "resistor" && !p.as
        ? (p.name ?? `${say(p.ohms) ?? p.ohms}Ω`)
        : p.name;
/** What a lamp turns into light and heat, in watts. */
const watts = (b: Board, s = run(b)) =>
  s.short
    ? []
    : leaves(b.load).flatMap((p) => (p.kind === "lamp" ? [(s.amps[p.id] ?? 0) ** 2 * p.ohms] : []));
/** The small lights go faster where there is more current, and never so fast or so slow that one doesn't see it. */
const paceOf = (amps: number) => Math.min(2.2, Math.max(0.5, Math.abs(amps) ** 0.6));

export interface Shown {
  /** Beside each battery stands how hard it pushes. */
  volts?: boolean;
  /** The current with which a lamp shines as it should, in amps. Without it every lamp that has a current does. */
  full?: number;
  /** Or what the strongest lamp of all that are compared turns into light, in watts. */
  most?: number;
  /** The thread of this one is torn, and nothing flows. */
  torn?: string;
}
/** A circuit as the wall of the street draws it. Which of its parts has a current, the solver says. */
export function planOf(
  board: Board,
  wall: Wall,
  size: number,
  { volts, full, most, torn }: Shown = {},
): Plan {
  const { amps, short } = torn ? { amps: {} as Record<string, number>, short: false } : run(board);
  const turned = new Set(board.cells.filter((c) => c.turned).map((c) => c.id));
  const { from, around, at } = begins(wall);
  // Nearly all of it goes past the lamps when there is a way without them.
  const flows = (s: Spot) => Math.abs(amps[s.part.id] ?? 0) > (short && s.part.kind === "lamp" ? 0.1 : FLOWS);
  const much = (p: Leaf) => {
    const now = Math.abs(amps[p.id] ?? 0);
    if (p.kind !== "lamp") return;
    return full ? now / full : most ? Math.sqrt((now ** 2 * p.ohms) / most) : undefined;
  };
  const [lamp] = wall.spots.filter((s) => s.part.kind === "lamp").sort((a, b) => a.at[1] - b.at[1]);
  const back = wall.lines[0] && along(wall.lines[0], amps, turned) < -FLOWS;
  return {
    ...(back && { back }),
    wide: wall.wide,
    high: wall.high,
    size,
    around,
    lamp: at.get(lamp?.part.id ?? "") ?? 0,
    lines: wall.lines.map((l, i) => {
      const now = Math.abs(along(l, amps, turned));
      return {
        points: l.points,
        from: from[i] ?? 0,
        on: !l.maybe && now > FLOWS,
        pace: paceOf(now),
        ...(l.maybe && { maybe: true }),
        ...((short ? now > HOT : now > (board.bears ?? HOT)) && { hot: true }),
      };
    }),
    parts: wall.spots.map((s) => {
      const p = s.part;
      const name = nameOf(p, volts);
      const light = much(p);
      return {
        sign: signOf(p),
        at: s.at,
        turn: s.turn,
        mirror: s.mirror,
        out: s.out,
        half: bodyOf(p) / 2,
        from: Math.max(0, (at.get(p.id) ?? 0) - bodyOf(p) / 2),
        on: flows(s),
        ...(p.turned && { turned: true }),
        ...(p.kind === "switch" && !p.shut && { open: true }),
        ...(p.mark && { mark: p.mark }),
        ...(name && { name }),
        ...(p.as === "thin" && { long: p.long ?? 1, strands: p.strands ?? 1 }),
        ...(p.kind === "lamp" && { pace: paceOf(amps[p.id] ?? 0) }),
        ...(light !== undefined && { much: light }),
        ...(torn === p.id && { burnt: true }),
      };
    }),
  };
}

const isLamp = (t: Tree) => "kind" in t && t.kind === "lamp";
/** Three that are compared hang side by side, each in a third of the wall. */
function beside(boards: readonly Board[], shown: Shown): Plan {
  // All of them as high as the one with the most batteries, or with the longest wire.
  const tall = Math.max(
    2.4,
    ...boards.map((b) => b.cells.length * 1.25 + 0.2),
    ...boards.flatMap((b) => leaves(b.load).map((p) => (p.as === "thin" ? 1 + 0.75 * (p.long ?? 1) : 0))),
  );
  const all = boards.map((b) => {
    // A narrow one: the batteries one over the other at its side, the lamp on top, and what else there is across from the batteries.
    const row = isRow(b.load) ? [...b.load.row] : [b.load];
    row.sort((x, y) => Number(isLamp(y)) - Number(isLamp(x)));
    const own = { ...b, load: { row } };
    const wall = lay(own, { side: 1, mirror: false }, { sides: [1, row.length - 1, 0], least: [tall, 2.7] });
    return { b: own, wall };
  });
  const gap = 0.6;
  const wide = all.reduce((w, { wall }) => w + wall.wide + gap, -gap);
  const high = Math.max(...all.map(({ wall }) => wall.high));
  const size = Math.min(MOST, WIDE / wide, HIGH / (high + 1.4));
  const plans = all.map(({ b, wall }) => planOf(b, wall, size, shown));
  const around = Math.max(...plans.map((p) => p.around));
  // The first one is on the right, as one reads.
  let from = wide;
  const moved = plans.map((p, i) => {
    from -= p.wide;
    const [dx, dy, far] = [from, high - p.high, i * around];
    from -= gap;
    const by = ([x, y]: readonly [number, number]) => [x + dx, y + dy] as const;
    return {
      lines: p.lines.map((l) => ({ ...l, points: l.points.map(by), from: l.from + far })),
      parts: [
        ...p.parts.map((q) => ({ ...q, at: by(q.at), from: q.from + far })),
        {
          sign: "mark" as const,
          // Under it: inside there are its numbers.
          at: by([p.wide * 0.55, p.high + 1.15]),
          turn: 0,
          mirror: false,
          out: [0, 1] as const,
          half: 0,
          from: far,
          on: false,
          bare: true as const,
          mark: LETTERS[i] ?? "",
        },
      ],
    };
  });
  return {
    wide,
    high: high + 0.9,
    size,
    apart: true,
    around: around * plans.length,
    lamp: 0,
    lines: moved.flatMap((m) => m.lines),
    parts: moved.flatMap((m) => m.parts),
  };
}

/** What of it is shown, as its stage says. */
function shownOf(e: Pick<Exercise, "boards" | "stage" | "after"> & { choices?: Exercise["choices"] }): Shown {
  // Until volts are met all the batteries are alike, and so are the lamps.
  const volts = STAGES.indexOf(e.stage) >= STAGES.indexOf("volts");
  if (!volts) return {};
  const lamp = leaves((e.boards[0] as Board).load).find((p) => p.kind === "lamp");
  if (lamp?.kind === "lamp" && lamp.most < 1e5) return { volts, full: lamp.good };
  // As strong as they are beside each other: among those that are compared, and among all that one may try.
  const all = [
    ...e.boards,
    ...(e.after ? [e.after] : []),
    ...(e.choices ?? []).flatMap((c) => c.board ?? []),
  ];
  const most = Math.max(...all.flatMap((b) => watts(b)));
  const compared = e.boards.length > 1 || e.stage === "ohms" || e.stage === "ways";
  return { volts, ...(compared && most > 0 && { most }) };
}
/** The circuit of an exercise as it waits, and as it is after something was tried: in the same place. */
export function plans(
  e: Pick<Exercise, "boards" | "laid" | "stage" | "after"> & { choices?: Exercise["choices"] },
) {
  const shown = shownOf(e);
  const board = e.boards[0] as Board;
  if (e.boards.length > 1) return (_?: Board) => beside(e.boards, shown);
  // There is room for every battery that may still be added.
  const room = (b: Board) => [...b.cells, ...leaves(b.load)].reduce((sum, p) => sum + wideOf(p), 0);
  const all = [board, ...(e.after ? [e.after] : []), ...(e.choices ?? []).flatMap((c) => c.board ?? [])];
  const biggest = all.reduce((a, b) => (room(b) > room(a) ? b : a));
  const { parted, laid } = fits(biggest, e.laid, ["loop", "source", "power"].includes(e.stage));
  const size = Math.min(...all.map((b) => sizeOf(lay(b, laid, parted))));
  return (b: Board = board, torn?: string) => planOf(b, lay(b, laid, parted), size, { ...shown, torn });
}

/** The battery on the left, the lamp above and the switch on the right, where one stands. */
const FIRST: { laid: Laid; parted: Parted } = {
  laid: { side: 1, mirror: false },
  parted: { sides: [1, 1, 0], lie: [0.5, 0.72, 0.5], least: [1.9, 3.3] },
};
export const firstPlan = (b: Board, shows?: Plan["shows"], shown?: Shown): Plan => {
  const wall = lay(b, FIRST.laid, FIRST.parted);
  // The switch keeps its place. What has more ways than one is made smaller, until the wall has room for it.
  const size = Math.min(MOST, isRow(b.load) ? MOST : sizeOf(wall));
  return { ...planOf(b, wall, size, shown), ...(shows && { shows }) };
};
