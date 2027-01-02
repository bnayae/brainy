import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { compare, type Fraction } from "./fraction";
import type { BoatsTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/** Two boats on ways of one length: which of two fractions is larger, and how one sees it without counting. */
export const LEVELS = 4;
/** The first one goes further, they go as far, or the second one goes further. */
export const SIDES = [1, 0, -1] as const;
export type Side = (typeof SIDES)[number];
export const further = ({ two: [a, b] }: BoatsTask): Side => Math.sign(compare(a, b)) as Side;

/** What is written down to say why, as in a book: "1/3 > 1/5". */
export type Reason = string;
const say = ({ n, of }: Fraction) => `${n}/${of}`;
const sign = (a: number, b: number) => (a === b ? "=" : a > b ? ">" : "<");
const size = (a: Fraction, b: Fraction) => `${say(a)} ${sign(compare(a, b), 0)} ${say(b)}`;
/** What is missing to the whole. */
export const rest = ({ n, of }: Fraction): Fraction => ({ n: of - n, of });
const HALF = { n: 1, of: 2 };

/** The reason that shows it, and two that say something else: that is also right, or only looks at one number. */
export function why({ two: [a, b], by }: BoatsTask): [right: Reason, ...others: Reason[]] {
  const tops = `${a.n} ${sign(a.n, b.n)} ${b.n}`;
  const bottoms = `${a.of} ${sign(a.of, b.of)} ${b.of}`;
  switch (by) {
    case "count":
      return [tops, bottoms, `${a.of} > ${Math.max(a.n, b.n)}`];
    case "size":
      return [size({ n: 1, of: a.of }, { n: 1, of: b.of }), bottoms, tops];
    case "half": {
      // The one that is on the other side of a half than the other.
      const one = compare(a, HALF) !== 0 ? a : b;
      return [size(one, HALF), tops, bottoms];
    }
    case "rest":
      return [size(rest(a), rest(b)), tops, bottoms];
    default: {
      const of = a.of % b.of === 0 ? a.of : b.of % a.of === 0 ? b.of : a.of * b.of;
      const to = (f: Fraction) => ({ n: (f.n * of) / f.of, of });
      return [size(to(a), to(b)), tops, bottoms];
    }
  }
}
const rules: PickRules<BoatsTask, Side, Reason> = {
  levels: LEVELS,
  options: () => SIDES,
  right: (task, side) => side === further(task),
  reasons(task, random) {
    const [right, ...others] = why(task);
    const all = shuffled([right, ...others], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ by }) => by,
    // What comes out is which of these two goes further, so any other two are another question.
    answer: ({ two }) => two.map(say).sort().join(),
    tells: ({ two }) => [two.map(say).sort().join()],
    size: ({ two: [a, b] }) => a.of + b.of,
    steps: () => [false, false, true],
  },
};
export type State = PickState<BoatsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Boats extends Picks<BoatsTask, Side, Reason> {
  constructor(o: Options<BoatsTask>) {
    super(rules, o);
  }
}
