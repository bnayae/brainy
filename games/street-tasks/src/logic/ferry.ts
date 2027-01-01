import type { FerryTask } from "./ferry-item";
import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { type Sum, worth } from "./fruit";
import { shuffled } from "./ladder";

/** Barrels and boats: what is left over says something else each time, and it is the question that decides. */
export const LEVELS = 5;
/** So many whole boats, and what is left. */
export const parted = ({ things, each }: FerryTask) => ({
  full: Math.floor(things / each),
  left: things % each,
});
export const answerOf = (t: FerryTask): number => {
  const { full, left } = parted(t);
  switch (t.ask) {
    case "boats":
      return full + (left ? 1 : 0);
    case "full":
    case "rope":
      return full;
    case "last":
      return left;
    case "back":
      return t.things;
  }
};
export const rightOf = (t: FerryTask) => t.offers.indexOf(answerOf(t));

/** What lies where once somebody chose: in each boat, on the quay, and where there should be something. */
export interface Loaded {
  boats: readonly number[];
  quay: number;
  /** So many were said for the last boat that aren't there. */
  lacks: number;
}
export function loaded(t: FerryTask, n: number): Loaded {
  const { full, left } = parted(t);
  const all = (many: number, of: number) => Array.from({ length: many }, () => of);
  if (t.ask === "last")
    return {
      boats: [...all(full, t.each), Math.min(n, left)],
      quay: Math.max(0, left - n),
      lacks: Math.max(0, n - left),
    };
  if (t.ask === "back") return { boats: all(full, t.each), quay: left, lacks: 0 };
  const boats = all(n, 0).map((_, i) => Math.max(0, Math.min(t.each, t.things - i * t.each)));
  return { boats, quay: Math.max(0, t.things - n * t.each), lacks: 0 };
}

/** What is so about the rest, or how one reckons it. */
export type Reason =
  Sum | `${number}×${number}+${number}` | `${number}+${number}+${number}` | "short" | "more" | "none";
/** What a reason comes to. */
export const comes = (r: string) => {
  const [, a = 0, sign, b = 0, c = 0] = /^(\d+)([×+])(\d+)\+(\d+)$/.exec(r) ?? [];
  return sign ? (sign === "×" ? +a * +b : +a + +b) + +c : worth(r);
};
/** Only looked at, as an example. In all that is asked about the full ones there are three of them. */
const SMALL = (
  [
    [7, 3],
    [9, 4],
    [11, 5],
  ] as const
).map(
  ([things, each]): FerryTask => ({
    id: `small-${things}-${each}`,
    level: 1,
    ask: "full",
    things,
    each,
    offers: [2, 1, 3],
  }),
);
const rules: PickRules<FerryTask, number, Reason> = {
  levels: LEVELS,
  options: (t) => t.offers,
  right: (t, n) => n === answerOf(t),
  reasons(t, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    const { full, left } = parted(t);
    switch (t.ask) {
      case "boats":
        // One more boat for what is left. When nothing is left the whole boats take all of it.
        return left
          ? mix(`${full}+1`, `${full}+${left === 1 ? 2 : left}`, `${full}−1`)
          : mix(`${full}×${t.each}`, `${full}+${t.each}`, `${full + 1}×${t.each}`);
      case "full":
      case "rope":
        return mix("short", "more", "none");
      case "last":
        return mix(
          `${t.things}−${full * t.each}`,
          `${t.things}−${t.each}`,
          `${t.things}−${full === t.each ? full * (t.each - 1) : full}`,
        );
      case "back":
        return mix(`${full}×${t.each}+${left}`, `${full}+${t.each}+${left}`, `${full + 1}×${t.each}+${left}`);
    }
  },
  example: {
    among: (t) => (t.ask === "full" ? SMALL : null),
    kind: (t) => `${t.ask} ${parted(t).left > 0}`,
    answer: answerOf,
    tells: (t) => (t.ask === "last" ? [answerOf(t)] : [answerOf(t), parted(t).full]),
    size: ({ things }) => things,
    steps: () => [false, true, true],
  },
};
export type State = PickState<FerryTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Ferry extends Picks<FerryTask, number, Reason> {
  constructor(o: Options<FerryTask>) {
    super(rules, o);
  }
}
