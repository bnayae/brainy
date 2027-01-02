import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction, inParts, simplest } from "./fraction";
import type { TowersTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * The towers under the crane: parts of different sizes can't be counted together. One looks for a size into which they
 * all break, and then it is as with parts of one size. On the last two levels there are three of them, and two ways to go:
 * one size for all three, or two of them first and then the third. The butterfly has only two wings, so it isn't a way here.
 */
export const LEVELS = 6;

const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
const least = (a: number, b: number) => (a * b) / shared(a, b);
/** What stands there when it begins. */
export const rows = ({ a, b, c }: TowersTask): readonly Fraction[] => (c ? [a, b, c] : [a, b]);
/** The largest part into which all of them break. */
export const common = (task: TowersTask) => rows(task).reduce((of, f) => least(of, f.of), 1);
/** How many such parts each of them has, or null where it doesn't break into them. */
export const cut = (task: TowersTask, of: number) => rows(task).map((f) => inParts(f, of));
export function answer(task: TowersTask): Fraction {
  const of = common(task);
  const [p, ...rest] = cut(task, of).map((n) => n ?? 0);
  return fraction(
    rest.reduce((sum, n) => sum + (task.does === "add" ? n : -n), p ?? 0),
    of,
  );
}
/** The same in the fewest parts, when that is another way to write it. */
export function shorter(task: TowersTask): Fraction | null {
  const sum = answer(task);
  const less = simplest(sum);
  return less.of === sum.of ? null : less;
}

/** Two of the three that came together in parts of one size, and the one that waits. */
export interface Pair {
  two: readonly [number, number];
  last: number;
  of: number;
  sum: Fraction;
}
function pair(task: TowersTask, last: number, of: number): Pair | null {
  const all = rows(task);
  const two = [0, 1, 2].filter((i) => i !== last) as [number, number];
  const n = two.map((i) => inParts(all[i] ?? task.a, of));
  return n.includes(null) ? null : { two, last, of, sum: fraction((n[0] ?? 0) + (n[1] ?? 0), of) };
}
/** Whether such a part joins exactly two of three. */
export function joins(task: TowersTask, of: number): Pair | null {
  const all = cut(task, of);
  const last = all.indexOf(null);
  return task.c && last >= 0 && last === all.lastIndexOf(null) ? pair(task, last, of) : null;
}
/** Two first and then the third, in the way that leaves the largest parts: to see that it comes to the same height. */
export function around(task: TowersTask): Pair | null {
  if (!task.c) return null;
  const all = rows(task);
  const ways = [0, 1, 2].flatMap((last) => {
    const of = all.reduce((l, f, i) => (i === last ? l : least(l, f.of)), 1);
    const way = pair(task, last, of);
    return way ? [{ ...way, sum: simplest(way.sum) }] : [];
  });
  return ways.sort((x, y) => x.sum.of - y.sum.of || x.of - y.of)[0] ?? null;
}

/** How one wrote it down: the top numbers over what. `loose`: without breaking, everything as it stands. */
export type Reason =
  | { kind: "parts"; n: readonly number[]; of: number }
  | { kind: "loose"; n: readonly number[]; of: readonly number[] };
const rules: PickRules<TowersTask, number, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, of) => !cut(task, of).includes(null),
  reasons(task, random) {
    const of = common(task);
    const all = rows(task);
    const n = cut(task, of).map((x) => x ?? 0);
    const was = all.map((f) => f.n);
    const right: Reason = { kind: "parts", n, of };
    const offered = shuffled<Reason>(
      [
        right,
        { kind: "loose", n: was, of: all.map((f) => f.of) },
        // The bottom number was changed, and the top ones weren't; or the bottoms were put together.
        n.every((x, i) => x === was[i]) ? { kind: "parts", n, of: of * 2 } : { kind: "parts", n: was, of },
      ],
      random,
    );
    return { all: offered, right: offered.indexOf(right) };
  },
  example: {
    kind: ({ does, c }) => `${does}-${c ? "three" : "two"}`,
    answer: common,
    tells: (task) => [common(task)],
    size: (task) => common(task) + rows(task).reduce((sum, f) => sum + f.n, 0),
    steps: () => [false, false, false, true, true],
  },
};
export type State = PickState<TowersTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
/** The two that are together already, if one goes that way. */
export const joined = ({ task, did }: Pick<State, "task" | "did">): Pair | null => {
  for (const i of did.tried) {
    const way = joins(task, task.offers[i] ?? 0);
    if (way) return way;
  }
  return null;
};
/** What stands there now: the two that are together are one. */
export const standing = (s: Pick<State, "task" | "did">): readonly Fraction[] => {
  const way = joined(s);
  return way ? [way.sum, rows(s.task)[way.last] ?? s.task.b] : rows(s.task);
};
export class Towers extends Picks<TowersTask, number, Reason> {
  constructor(o: Options<TowersTask>) {
    super(rules, o);
  }
  /** A size that fits two of three is no mistake: these two come together, and the third one waits. */
  override choose(i: number) {
    const { task, did } = this.state;
    if (this.can(i) && !joined(this.state) && joins(task, task.offers[i] ?? 0))
      this.change({ pick: i, tried: [...did.tried, i] });
    else super.choose(i);
  }
}
