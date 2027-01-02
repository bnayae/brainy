import { shuffled } from "../ladder";
import { Flow, type Kept, keptOf as kept, type Options, type Rules, type State as StateOf } from "./flow";
import { type Fraction, fraction, simplest } from "./fraction";
import type { ButterflyTask } from "./item";

/**
 * The butterfly: a wing ties each top number with the bottom one of the other fraction, and the body ties the bottoms. It
 * comes after the common denominator, because that is what the body is.
 */
export const LEVELS = 4;
/** The four numbers: the top ones, and then the bottom ones. */
export type Corner = 0 | 1 | 2 | 3;
export type Tie = "first" | "second" | "body";
export const TIES: Readonly<Record<Tie, readonly [Corner, Corner]>> = {
  first: [0, 3],
  second: [1, 2],
  body: [2, 3],
};
export const ALL = ["first", "second", "body"] as const satisfies readonly Tie[];

export const numbers = ({ a, b }: ButterflyTask) => [a.n, b.n, a.of, b.of] as const;
export function product(task: ButterflyTask, tie: Tie): number {
  const all = numbers(task);
  const [p, q] = TIES[tie];
  return all[p] * all[q];
}
export const answer = (task: ButterflyTask): Fraction =>
  fraction(
    product(task, "first") + (task.does === "add" ? 1 : -1) * product(task, "second"),
    product(task, "body"),
  );
/** The same in fewer parts, when there is such a way to write it. */
export function shorter(task: ButterflyTask): Fraction | null {
  const sum = answer(task);
  const less = simplest(sum);
  return less.of === sum.of ? null : less;
}
const tieOf = (p: number, q: number) => ALL.find((t) => TIES[t].every((c) => c === p || c === q) && p !== q);

export interface Did {
  tied: readonly Tie[];
  /** The number that a ribbon is held from. */
  held: Corner | null;
  /** Two that were tied now, and don't belong together. */
  bad: readonly [Corner, Corner] | null;
}
/** How it is written in the end. `sum`: the wings together over the body. */
export interface Reason {
  kind: "sum" | "bottoms" | "times";
  top: string;
  of: string;
}
const rules: Rules<ButterflyTask, Did, NonNullable<Did["bad"]>, Reason> = {
  levels: LEVELS,
  fresh: () => ({ tied: [], held: null, bad: null }),
  check: (_, { bad }) => bad,
  reasons(task, random) {
    const [p, q, body] = ALL.map((t) => product(task, t));
    const sign = task.does === "add" ? "+" : "−";
    const right: Reason = { kind: "sum", top: `${p}${sign}${q}`, of: `${body}` };
    const all = shuffled<Reason>(
      [
        right,
        { kind: "bottoms", top: `${p}${sign}${q}`, of: `${task.a.of}+${task.b.of}` },
        { kind: "times", top: `${p}×${q}`, of: `${body}` },
      ],
      random,
    );
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ does }) => does,
    answer: (task) => `${answer(task).n}/${answer(task).of}`,
    tells: (task) => [`${answer(task).n}/${answer(task).of}`],
    size: (task) => product(task, "body"),
    steps: () =>
      [0, 1, 2, 3, 3].map((many, i) => ({
        did: { tied: ALL.slice(0, many), held: null, bad: null },
        phase: i > 3 ? ("done" as const) : ("do" as const),
      })),
  },
};
export type State = StateOf<ButterflyTask, Did, NonNullable<Did["bad"]>, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Butterfly extends Flow<ButterflyTask, Did, NonNullable<Did["bad"]>, Reason> {
  constructor(o: Options<ButterflyTask>) {
    super(rules, o);
  }
  /** What is tied next, for whoever asks. */
  get wants(): Tie | null {
    return ALL.find((t) => !this.state.did.tied.includes(t)) ?? null;
  }
  /** Somebody at this number takes a ribbon from it, ties it there, or lets go of it. */
  touch(corner: Corner) {
    const { tied, held } = this.state.did;
    if (!this.free) return;
    if (held === null) return this.change({ tied, held: corner, bad: null });
    if (held === corner) return this.change({ tied, held: null, bad: null });
    const tie = tieOf(held, corner);
    if (!tie) {
      this.change({ tied, held: null, bad: [held, corner] });
      return this.send();
    }
    const all = tied.includes(tie) ? tied : [...tied, tie];
    this.change({ tied: all, held: null, bad: null });
    if (all.length === ALL.length) this.send();
  }
}
