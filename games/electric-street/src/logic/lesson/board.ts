import type { Element, Kind, Node } from "../circuits";
import { type Solution, say, settle, solve } from "../circuits";

/**
 * One part on the wall. What it does is its `Kind`, and the solver knows nothing else of it. The rest says how it is
 * shown: a wire may be a meter, and a resistor a long thin wire.
 */
export type Leaf = Kind & {
  id: string;
  /** The letter beside it, by which a question speaks of it. */
  mark?: string;
  /** Laid the other way round. */
  turned?: boolean;
  /** What is written at it: a material, or what a meter shows. */
  name?: string;
  as?: "meter" | "bar" | "thin" | "fuse" | "maybe";
  /** A thin wire: how long it is, and how many of them lie side by side. */
  long?: number;
  strands?: number;
};
/** Parts one after another, or ways side by side. Whatever is made of these two can always be drawn and solved. */
export type Tree = Leaf | { row: readonly Tree[] } | { side: readonly Tree[] };
/** A circuit on the wall: cells in a row from the minus to the plus, and what the current goes through on its way back. */
export interface Board {
  cells: readonly Leaf[];
  load: Tree;
  /** More amps than this are too much for its wires, and they glow. */
  bears?: number;
}

export const isRow = (t: Tree): t is { row: readonly Tree[] } => "row" in t;
export const isSide = (t: Tree): t is { side: readonly Tree[] } => "side" in t;

export const leaves = (t: Tree): Leaf[] =>
  isRow(t) ? t.row.flatMap(leaves) : isSide(t) ? t.side.flatMap(leaves) : [t];
export const all = (b: Board): Leaf[] => [...b.cells, ...leaves(b.load)];

const lay = (t: Tree, from: Node, to: Node, name: string): Element[] => {
  if (isRow(t)) {
    const last = t.row.length - 1;
    const at = (i: number) => (i === 0 ? from : i > last ? to : `${name}.${i}`);
    return t.row.flatMap((p, i) => lay(p, at(i), at(i + 1), `${name}.${i}r`));
  }
  if (isSide(t)) return t.side.flatMap((p, i) => lay(p, from, to, `${name}.${i}s`));
  const { mark: _, turned, name: __, as: ___, long: ____, strands: _____, ...part } = t;
  return [{ ...part, from: turned ? to : from, to: turned ? from : to } as Element];
};
/** The parts with their posts, for the solver. */
export const wired = (b: Board): Element[] => [
  ...lay({ row: b.cells }, "minus", "plus", "c"),
  ...lay(b.load, "plus", "minus", "l"),
];
/** The cells of the solver have a grain of ohms of their own, and with a strong current it shows. Here it is taken off. */
const plain = (n: number) => {
  for (const d of [1, 2, 3, 4]) {
    const near = Math.round(n * d) / d;
    if (Math.abs(n - near) < 4e-4 * Math.max(1, Math.abs(n))) return near;
  }
  return n;
};
const each = (all: Record<string, number>) =>
  Object.fromEntries(Object.entries(all).map(([k, n]) => [k, plain(n)]));
const tidy = (s: Solution): Solution => ({ ...s, amps: each(s.amps), volts: each(s.volts) });
export const run = (b: Board): Solution => tidy(solve(wired(b)));
/** Until nothing burns any more. */
export const rest = (b: Board): Solution[] => settle(wired(b)).map(tidy);

/** The same board with other parts in the place of some. */
export function swap(b: Board, by: Readonly<Record<string, (part: Leaf) => Tree>>): Board {
  const go = (t: Tree): Tree =>
    isRow(t) ? { row: t.row.map(go) } : isSide(t) ? { side: t.side.map(go) } : (by[t.id]?.(t) ?? t);
  return { cells: b.cells.map((c) => go(c) as Leaf), load: go(b.load) };
}

export const LETTERS = ["א", "ב", "ג", "ד", "ה"] as const;

/** A cell of the street pushes with 3 volts. */
export const CELL = 3;
export const cellsOf = (volts: readonly number[], turned: readonly boolean[] = []): Leaf[] =>
  volts.map((v, i) => ({ id: `cell${i}`, kind: "cell", volts: v, ...(turned[i] && { turned: true }) }));
export const cells = (count: number): Leaf[] => cellsOf(Array.from({ length: count }, () => CELL));
/** A lamp that always has the same ohms, as in every sum of the street. A real thread gets hot, and then it has more. */
export const lamp = (
  id: string,
  ohms = 3,
  more: Partial<{ mark: string; good: number; most: number }> = {},
): Leaf => ({
  id,
  kind: "lamp",
  ohms,
  good: more.good ?? 1,
  most: more.most ?? 1e6,
  ...(more.mark && { mark: more.mark }),
});
export const resistor = (id: string, ohms: number, mark?: string): Leaf => ({
  id,
  kind: "resistor",
  ohms,
  ...(mark && { mark }),
});
/** How much harder it is to get through, beside copper of the same size. Iron: about six times. */
export const HARD: Readonly<Record<string, number>> = { נחושת: 1, ברזל: 6 };
/**
 * A wire so thin and long that it holds the current back. Twice as long holds back twice as much, and two wires side
 * by side let twice as much through as one.
 */
export const thin = (id: string, long: number, strands: number, of?: string): Leaf => ({
  id,
  kind: "resistor",
  as: "thin",
  long,
  strands,
  ohms: ((of ? (HARD[of] as number) : 3) * long) / strands,
  ...(of && { name: of }),
});
/** `name`: how many amps it bears. */
export const fuse = (id: string, name: string, mark?: string): Leaf => ({
  id,
  kind: "wire",
  as: "fuse",
  name,
  ...(mark && { mark }),
});
export const meter = (id: string, mark: string, name = "?"): Leaf => ({
  id,
  kind: "wire",
  as: "meter",
  mark,
  name,
});
export const amps = (s: Solution, id: string) => Math.abs(s.amps[id] ?? 0);
/** Below this, in amps, a lamp is dark. */
export const DARK = 1e-3;
/** The same circuit, and every meter in it shows what goes through it. */
export function reads(b: Board): Board {
  const now = run(b);
  return swap(
    b,
    Object.fromEntries(
      leaves(b.load)
        .filter((p) => p.as === "meter")
        .map((p) => [p.id, (m: Leaf): Leaf => ({ ...m, name: say(amps(now, m.id)) ?? "?" })]),
    ),
  );
}
