import { type Plan, type PlanPart, ROOM } from "@brainy/world/electric";
import { type Board, type Exercise, isRow, LETTERS, type Leaf, leaves, run } from "../logic";
import { along, begins, bodyOf, type Laid, lay, type Parted, type Spot, type Wall } from "./wall";

/** In metres: how wide and how high the place for a circuit on the wall is, and the biggest that a unit of it may be. */
const [WIDE, HIGH] = [ROOM.from - ROOM.to, ROOM.high - ROOM.low];
const MOST = 0.84;
/** One that is nearly as big as the biggest will do. Then chance says how it lies, so that the wall isn't always the same. */
const NEARLY = 0.9;
/** A current that is seen. */
const FLOWS = 1e-3;

/** The ways to part so many things among three sides, in their order. */
const parts = (n: number) =>
  Array.from({ length: n + 1 }, (_, a) =>
    Array.from({ length: n + 1 - a }, (_, b): Parted => ({ sides: [a, b, n - a - b] })),
  ).flat();
const sizeOf = (w: Wall) => Math.min(MOST, WIDE / w.wide, HIGH / w.high);
/** The lamp hangs above, so that its two wires go to the street lamp and cross nothing. */
const reaches = (w: Wall) => {
  const lamp = w.spots.find((s) => s.part.kind === "lamp");
  return !lamp || lamp.out[1] < -0.5;
};

/** As big as the wall lets it be, and laid as the exercise says among those that are nearly as big. */
export function fits(board: Board, laid: Laid): { wall: Wall; parted: Parted; laid: Laid; size: number } {
  const n = isRow(board.load) ? board.load.row.length : 1;
  const all = parts(n).flatMap((parted) =>
    [0, 1, 2, 3].flatMap((side) =>
      [false, true].flatMap((mirror) => {
        const way = { side, mirror };
        const wall = lay(board, way, parted);
        return reaches(wall) ? [{ wall, parted, laid: way, size: sizeOf(wall) }] : [];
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
  p.kind === "cell"
    ? "battery"
    : p.kind === "lamp" || p.kind === "switch"
      ? p.kind
      : p.as === "bar" || p.as === "meter"
        ? p.as
        : p.kind === "block"
          ? "gap"
          : "mark";

export interface Shown {
  /** Beside each battery stands how hard it pushes. */
  volts?: boolean;
  /** The current with which a lamp shines as it should, in amps. Without it every lamp that has a current does. */
  full?: number;
  /** The thread of the lamp is torn, and nothing flows. */
  torn?: boolean;
}
/** A circuit as the wall of the street draws it. Which of its parts has a current, the solver says. */
export function planOf(board: Board, wall: Wall, size: number, { volts, full, torn }: Shown = {}): Plan {
  const { amps } = torn ? { amps: {} as Record<string, number> } : run(board);
  const turned = new Set(board.cells.filter((c) => c.turned).map((c) => c.id));
  const { from, around, at } = begins(wall);
  const flows = (s: Spot) => Math.abs(amps[s.part.id] ?? 0) > FLOWS;
  const lamp = wall.spots.find((s) => s.part.kind === "lamp");
  const back = wall.lines[0] && along(wall.lines[0], amps, turned) < -FLOWS;
  return {
    ...(back && { back }),
    wide: wall.wide,
    high: wall.high,
    size,
    around,
    lamp: at.get(lamp?.part.id ?? "") ?? 0,
    lines: wall.lines.map((l, i) => ({
      points: l.points,
      from: from[i] ?? 0,
      on: Math.abs(along(l, amps, turned)) > FLOWS,
    })),
    parts: wall.spots.map((s) => {
      const p = s.part;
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
        ...(p.name && { name: p.name }),
        ...(volts && p.kind === "cell" && { name: `${p.volts}V` }),
        ...(full && p.kind === "lamp" && { much: Math.abs(amps[p.id] ?? 0) / full }),
        ...(torn && p.kind === "lamp" && { burnt: true }),
      };
    }),
  };
}

/** Three that are compared hang side by side, each in a third of the wall. */
function beside(boards: readonly Board[], shown: Shown): Plan {
  // All of them as high as the one with the most batteries.
  const tall = Math.max(2.4, ...boards.map((b) => b.cells.length * 1.25 + 0.2));
  const all = boards.map((b) => {
    // A narrow one: the batteries one over the other at its side, and the lamp on top.
    const wall = lay(b, { side: 1, mirror: false }, { sides: [1, 0, 0], least: [tall, 2.7] });
    return { b, wall };
  });
  const gap = 0.6;
  const wide = all.reduce((w, { wall }) => w + wall.wide + gap, -gap);
  const high = Math.max(...all.map(({ wall }) => wall.high));
  const size = Math.min(MOST, WIDE / wide, HIGH / (high + 0.5));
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
          // Away from the batteries and what is written on them.
          at: by([p.wide * 0.66, p.high / 2 + 0.5]),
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
    high,
    size,
    around: around * plans.length,
    lamp: 0,
    lines: moved.flatMap((m) => m.lines),
    parts: moved.flatMap((m) => m.parts),
  };
}

/** What of it is shown, as its stage says. */
function shownOf(e: Pick<Exercise, "boards" | "stage">): Shown {
  if (e.stage !== "volts") return {};
  const lamp = leaves((e.boards[0] as Board).load).find((p) => p.kind === "lamp");
  const good = lamp?.kind === "lamp" && lamp.most < 1e5 ? lamp.good : undefined;
  const most = Math.max(...e.boards.map((b) => Math.abs(run(b).amps.lamp ?? 0)));
  return { volts: true, full: good ?? (e.boards.length > 1 ? most : undefined) };
}
/** The circuit of an exercise as it waits, and as it is after something was tried: in the same place. */
export function plans(e: Pick<Exercise, "boards" | "laid" | "stage"> & { choices?: Exercise["choices"] }) {
  const shown = shownOf(e);
  const board = e.boards[0] as Board;
  if (e.boards.length > 1) return (_?: Board) => beside(e.boards, shown);
  // There is room for every battery that may still be added.
  const biggest = [board, ...(e.choices ?? []).flatMap((c) => c.board ?? [])].reduce((a, b) =>
    b.cells.length > a.cells.length ? b : a,
  );
  const { parted, laid, size } = fits(biggest, e.laid);
  return (b: Board = board, torn = false) => planOf(b, lay(b, laid, parted), size, { ...shown, torn });
}

/** The battery on the left, the lamp above and the switch on the right, where one stands. */
const FIRST: { laid: Laid; parted: Parted } = {
  laid: { side: 1, mirror: false },
  parted: { sides: [1, 1, 0], lie: [0.5, 0.72, 0.5], least: [1.9, 3.3] },
};
export const firstPlan = (b: Board, shows?: Plan["shows"], shown?: Shown): Plan => ({
  ...planOf(b, lay(b, FIRST.laid, FIRST.parted), MOST, shown),
  ...(shows && { shows }),
});
