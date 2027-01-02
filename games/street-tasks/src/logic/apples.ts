import type { ApplesTask } from "./apples-item";
import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { treatOf as comes, type Sum, worth } from "./fruit";
import { shuffled } from "./ladder";

/** Apples under a cloth, and a monkey that takes some of them. One finds out how many are left, and doesn't count them. */
export const LEVELS = 5;
export const leftOf = (t: ApplesTask) => t.from - t.take;
/** What is asked for: how many are left, or how many it took. */
export const meant = (t: ApplesTask) => (t.ask === "took" ? t.take : leftOf(t));
export const isRight = (t: ApplesTask, n: number) => n === meant(t);
export const rightOf = (t: ApplesTask) => t.offers.findIndex((n) => isRight(t, n));
/** What one says together with what one knows: if it isn't as many as there were, something is wrong. */
export const sumOf = (t: ApplesTask, n: number) => n + (t.ask === "took" ? leftOf(t) : t.take);

/** The way down or up in two steps, over a round number. */
export const stepsOf = (t: ApplesTask): readonly [first: number, then: number] => {
  const left = leftOf(t);
  switch (t.ask) {
    // As many as there are over the ten, and then the rest.
    case "ten":
      return [t.from - 10, t.take - (t.from - 10)];
    // Up to the next ten, and then on.
    case "took":
      return [Math.ceil(left / 10) * 10 - left, t.from - Math.ceil(left / 10) * 10];
    // Whole tens, and how many too many that was.
    case "near": {
      const round = Math.ceil(t.take / 10) * 10;
      return [round, round - t.take];
    }
    case "rows":
      return [Math.floor(left / 10) * 10, left % 10];
    case "take":
      return [left, t.take];
  }
};
/** How one knows it. */
const rules: PickRules<ApplesTask, number, Sum> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: isRight,
  reasons(t, random) {
    const mix = (right: Sum, ...others: Sum[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    const [a, b] = stepsOf(t);
    const left = leftOf(t);
    switch (t.ask) {
      // It is right when both together are as many as there were.
      case "take":
        return mix(`${left}+${t.take}`, `${t.from}+${t.take}`, `${t.from}+${left}`);
      case "ten":
        return mix(`10−${b}`, `10−${t.take}`, `${t.from}−${b}`);
      case "took":
        return mix(`${a}+${b}`, `${left % 10}+${b}`, `${a}+${left % 10}`);
      case "rows":
        return mix(`${a}+${b}`, `${a}−${b}`, `${Math.floor(t.from / 10) * 10}+${b}`);
      case "near": {
        const less = t.from - a;
        return mix(`${less}+${b}`, `${less}−${b}`, `${t.from}−${b}`);
      }
    }
  },
  example: {
    kind: ({ ask }) => ask,
    answer: meant,
    tells: (t) => [
      meant(t),
      ...stepsOf(t),
      ...(t.ask === "near" ? [t.from - stepsOf(t)[0]] : []),
      // One counts back, and says each number on the way.
      ...(t.ask === "take" ? Array.from({ length: t.take }, (_, i) => t.from - 1 - i) : []),
    ],
    size: ({ from }) => from,
    steps: () => [false, true, true],
  },
};
/** What the right reason comes to. */
export const shows = (t: ApplesTask) => (t.ask === "take" ? t.from : meant(t));
export { worth };

/** What lies in one place: an apple, nothing any more, one that comes back to check it, or one that is missing then. */
export type Lies = "fruit" | "gone" | "back" | "lacks";
/** So many lie beside each other. */
export const colsOf = (t: ApplesTask) => (t.from <= 10 ? 5 : 10);
/** Row after row, which of them are still there. What was taken is taken as one counts it: tens from tens. */
export function after(t: ApplesTask): Lies[] {
  const cols = colsOf(t);
  const all: Lies[] = Array.from({ length: t.from }, () => "fruit");
  const take = (from: number, many: number) => void all.fill("gone", from, from + many);
  if (t.ask === "rows" || t.ask === "near") {
    const round = stepsOf(t)[t.ask === "near" ? 0 : 1];
    const many = t.ask === "near" ? round : t.take;
    const whole = Math.floor(t.from / cols) * cols;
    take(whole - many, many);
    // One took whole rows, and so many come back.
    if (t.ask === "near") all.fill("fruit", whole - many, whole - many + stepsOf(t)[1]);
  } else take(t.from - t.take, t.take);
  return all;
}
/** To check what was said: that many, then the others that one knows of, and the places that stay empty. */
export function checked(t: ApplesTask, said: number): { places: Lies[]; out: number } {
  const first = t.ask === "took" ? leftOf(t) : said;
  const sum = sumOf(t, said);
  const places = Array.from(
    { length: t.from },
    (_, i): Lies => (i < first ? "fruit" : i < sum ? "back" : "lacks"),
  );
  return { places, out: Math.max(0, sum - t.from) };
}

export type State = PickState<ApplesTask, Sum>;
export const treatOf = (s: State, nth: number) => comes(s, nth);
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Apples extends Picks<ApplesTask, number, Sum> {
  constructor(o: Options<ApplesTask>) {
    super(rules, o);
  }
}
