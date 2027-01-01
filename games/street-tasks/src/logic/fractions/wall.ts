import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import type { Fraction } from "./fraction";
import type { WallTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * The wall of bricks: equal fractions. A brick breaks into smaller ones that are all alike, or some of them are glued into a
 * larger one, and it is as long as before. On the last level one says how many of the small ones are as long.
 */
export const LEVELS = 4;

/** By how much both numbers grow, or shrink. */
export const factor = ({ from, to }: WallTask) => Math.max(from.of, to) / Math.min(from.of, to);
export const answer = (task: WallTask): Fraction => ({
  n: (task.from.n * task.to) / task.from.of,
  of: task.to,
});
/** What lies on the lower ledge after it was broken by `pick`, or glued: so many new ones, and so many that were left over. */
export function pieces(task: WallTask, pick: number): { now: Fraction; left: Fraction } {
  const { from, to, does } = task;
  if (does === "count") return { now: { n: pick, of: to }, left: { n: 0, of: from.of } };
  if (does === "break") return { now: { n: from.n * pick, of: from.of * pick }, left: { n: 0, of: from.of } };
  const n = Math.floor(from.n / pick);
  return { now: { n, of: from.of / pick }, left: { n: from.n - n * pick, of: from.of } };
}

/** What happened to the numbers. `both`: the top one and the bottom one. `add`: it was added, or taken away. `one`: only one of them. */
export interface Reason {
  kind: "both" | "add" | "one";
  from: Fraction;
  by: number;
  /** Into larger parts. */
  less: boolean;
}
const rules: PickRules<WallTask, number, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, pick) => (task.does === "count" ? pick === answer(task).n : pick === factor(task)),
  reasons(task, random) {
    const reason = { from: task.from, by: factor(task), less: task.to < task.from.of };
    const right: Reason = { ...reason, kind: "both" };
    const all = shuffled<Reason>([right, { ...reason, kind: "add" }, { ...reason, kind: "one" }], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ does }) => does,
    answer: (task) => (task.does === "count" ? answer(task).n : factor(task)),
    tells: (task) => (task.does === "count" ? [answer(task).n, factor(task)] : [factor(task)]),
    size: ({ from, to }) => Math.max(from.of, to) + from.n,
    steps: () => [false, false, true, true],
  },
};
export type State = PickState<WallTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Wall extends Picks<WallTask, number, Reason> {
  constructor(o: Options<WallTask>) {
    super(rules, o);
  }
}
