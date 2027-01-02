import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction } from "./fraction";
import type { BarrelsTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * The barrels of glass: parts of one size are put together, or taken away. The size of a part never changes, so only the
 * top numbers are counted. Then more than one barrel comes out, and on the last level three are poured together.
 */
export const LEVELS = 5;

/** What comes out. */
export const answer = ({ does, a, b, c = 0, of }: BarrelsTask): Fraction =>
  fraction(does === "take" ? a - b : does === "fill" ? of - a : a + b + c, of);
/** The same as whole ones and what is over. */
export const whole = ({ n, of }: Fraction) => ({ whole: Math.floor(n / of), rest: fraction(n % of, of) });

/**
 * The right one, and two that are often said: the bottom numbers were put together too, and one part too many or too few.
 * They lie in another order for each task, and always the same for one.
 */
export function offers(task: BarrelsTask): readonly Fraction[] {
  const { does, a, b, c, of } = task;
  const { n } = answer(task);
  const off = n + 1 > of && n <= of ? n - 1 : n % 2 || n === 1 ? n + 1 : n - 1;
  const common =
    does === "add" ? fraction(n, of * (c ? 3 : 2)) : does === "take" ? fraction(a + b, of) : fraction(a, of);
  const other = does === "fill" && a === off ? fraction(off + (off > n ? 1 : -1), of) : fraction(off, of);
  const all = [common, fraction(n, of), other.n ? other : fraction(n + 2, of)];
  const by = (a + b + of) % 3;
  return [...all.slice(by), ...all.slice(0, by)];
}

/** A barrel that shows it. `parts`: so many of one size. `before`: what there was before, side by side. */
export type Reason =
  { kind: "parts"; n: number; of: number } | { kind: "before"; all: readonly number[]; of: number };
const rules: PickRules<BarrelsTask, Fraction, Reason> = {
  levels: LEVELS,
  options: offers,
  right: (task, { n, of }) => n === answer(task).n && of === task.of,
  reasons(task, random) {
    const { n, of } = answer(task);
    const right: Reason = { kind: "parts", n, of };
    const all = shuffled<Reason>(
      [
        right,
        { kind: "parts", n, of: of * 2 },
        {
          kind: "before",
          all: [task.a, task.does === "fill" ? 1 : task.b, ...(task.c ? [task.c] : [])],
          of,
        },
      ],
      random,
    );
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: (task) => `${task.does}-${task.c ? "three" : "two"}-${answer(task).n > task.of}`,
    answer: (task) => answer(task).n,
    tells: (task) => [answer(task).n],
    size: ({ a, b, c = 0, of }) => a + b + c + of,
    steps: () => [false, false, true, true],
  },
};
export type State = PickState<BarrelsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Barrels extends Picks<BarrelsTask, Fraction, Reason> {
  constructor(o: Options<BarrelsTask>) {
    super(rules, o);
  }
}
