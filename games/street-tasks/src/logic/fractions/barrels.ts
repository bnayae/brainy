import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction } from "./fraction";
import type { BarrelsTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * The barrels of glass: parts of one size are put together, or taken away. The size of a part never changes, so only the
 * top numbers are counted. On the last level more than one barrel comes out.
 */
export const LEVELS = 4;

/** What comes out. */
export const answer = ({ does, a, b, of }: BarrelsTask): Fraction =>
  fraction(does === "take" ? a - b : does === "fill" ? of - a : a + b, of);
/** The same as whole ones and what is over. */
export const whole = ({ n, of }: Fraction) => ({ whole: Math.floor(n / of), rest: fraction(n % of, of) });

/**
 * The right one, and two that are often said: the bottom numbers were put together too, and one part too many or too few.
 * They lie in another order for each task, and always the same for one.
 */
export function offers(task: BarrelsTask): readonly Fraction[] {
  const { does, a, b, of } = task;
  const { n } = answer(task);
  const off = n + 1 > of && n <= of ? n - 1 : n % 2 || n === 1 ? n + 1 : n - 1;
  const common =
    does === "add" ? fraction(n, of * 2) : does === "take" ? fraction(a + b, of) : fraction(a, of);
  const other = does === "fill" && a === off ? fraction(off + (off > n ? 1 : -1), of) : fraction(off, of);
  const all = [common, fraction(n, of), other.n ? other : fraction(n + 2, of)];
  const by = (a + b + of) % 3;
  return [...all.slice(by), ...all.slice(0, by)];
}

/** A barrel that shows it. `parts`: so many of one size. `two`: what there was before, side by side. */
export type Reason =
  { kind: "parts"; n: number; of: number } | { kind: "two"; a: number; b: number; of: number };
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
        { kind: "two", a: task.a, b: task.does === "fill" ? 1 : task.b, of },
      ],
      random,
    );
    return { all, right: all.indexOf(right) };
  },
};
export type State = PickState<BarrelsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Barrels extends Picks<BarrelsTask, Fraction, Reason> {
  constructor(o: Options<BarrelsTask>) {
    super(rules, o);
  }
}
