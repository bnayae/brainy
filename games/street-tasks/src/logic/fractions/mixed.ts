import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import type { MixedTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * Pies that are more than one, put together or taken away: whole ones by themselves and slices by themselves. Slices that fill
 * a pie are one more whole, and where there are too few slices a whole one is cut.
 */
export const LEVELS = 5;
/** Into how many slices both of them are cut in the end. */
export const common = ({ a, b }: MixedTask) => Math.max(a.of, b.of);
/** Both of them in slices of that size. */
export function inSlices(task: MixedTask) {
  const of = common(task);
  return { of, a: (task.a.n * of) / task.a.of, b: (task.b.n * of) / task.b.of };
}
export const wholeAndRest = (n: number, of: number) => ({ whole: Math.floor(n / of), rest: n % of });
/** As one writes it: "2 3/4", or "3/4" when there is no whole one, or "2" when nothing is over. */
export function mixed(n: number, of: number): string {
  const { whole, rest } = wholeAndRest(n, of);
  return [whole || "", rest ? `${rest}/${of}` : ""].filter(Boolean).join(" ") || "0";
}
/** How much it is, whatever it is written as: also "2 5/4". */
export function amount(text: string): number {
  return text.split(" ").reduce((sum, t) => {
    const [n = "", of = "1"] = t.split("/");
    return sum + Number(n) / Number(of);
  }, 0);
}
/** So many slices there are in the end. */
export function result(task: MixedTask) {
  const { of, a, b } = inSlices(task);
  return { of, n: task.does === "add" ? a + b : a - b };
}
export const answer = (task: MixedTask) => {
  const { n, of } = result(task);
  return mixed(n, of);
};
/** Slices that fill a whole one, or a whole one that has to be cut because there are too few slices. */
export function carries(task: MixedTask): boolean {
  const { of, a, b } = inSlices(task);
  return task.does === "add" ? (a % of) + (b % of) >= of : a % of < b % of;
}
/** What is asked about it afterwards: how the slices of both are of one size, where a part came from, or how a whole is cut. */
export type Why = "size" | "cut" | "part";
export const whyOf = (task: MixedTask): Why =>
  task.a.of !== task.b.of ? "size" : task.does === "take" && carries(task) ? "cut" : "part";
/** The one of both whose slices are cut smaller. */
export const coarse = ({ a, b }: MixedTask) => (a.of < b.of ? a : b);

/** As `figures` reads it: a sum of slices, or another way of writing one of them. */
export type Reason = string;
function reasonsOf(task: MixedTask): [right: Reason, ...others: Reason[]] {
  const { of, a, b } = inSlices(task);
  const [p, q] = [a % of, b % of];
  if (whyOf(task) === "size") {
    const c = coarse(task);
    const { rest } = wholeAndRest(c.n, c.of);
    const by = of / c.of;
    // Only the number below was changed, or as much was added to both.
    return [`${rest * by}/${of}`, `${rest}/${of}`, `${rest + of - c.of}/${of}`, `${rest * by + 1}/${of}`];
  }
  if (whyOf(task) === "cut") {
    const { whole } = wholeAndRest(a, of);
    const now = (w: number, n: number) => `${w || ""} ${n}/${of}`.trim();
    // The whole one is still there although it was cut, or it was taken away and its slices aren't there.
    return [now(whole - 1, p + of), now(whole, p + of), now(whole - 1, p), now(whole - 1, p + 1)];
  }
  return task.does === "add"
    ? [`${p}/${of} + ${q}/${of}`, `${p}/${of} × ${q}/${of}`, `${p}/${of} + ${q}/${of * 2}`]
    : [`${p}/${of} − ${q}/${of}`, `${p}/${of} + ${q}/${of}`, `${p}/${of} × ${q}/${of}`];
}
const rules: PickRules<MixedTask, string, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, text) => text === answer(task),
  reasons(task, random) {
    const [right, ...others] = reasonsOf(task);
    const all = shuffled([right, ...[...new Set(others)].filter((o) => o !== right).slice(0, 2)], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: (task) => `${task.does}-${whyOf(task)}-${carries(task)}`,
    answer,
    tells: (task) => [answer(task)],
    size: (task) => result(task).n + common(task),
    steps: () => [false, false, true, true],
  },
};
export type State = PickState<MixedTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Mixed extends Picks<MixedTask, string, Reason> {
  constructor(o: Options<MixedTask>) {
    super(rules, o);
  }
}

/** What one may find out first: to count by itself what is whole, when slices are one more, how a whole is cut, and the size. */
export type Clue = "apart" | "full" | "cut" | "size";
export function cluesOf(task: MixedTask): readonly Clue[] {
  const all: Clue[] = ["apart"];
  if (task.a.of !== task.b.of) all.push("size");
  all.push(task.does === "add" ? "full" : "cut");
  return all;
}
