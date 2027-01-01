import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction, inParts, simplest } from "./fraction";
import type { TowersTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";

/**
 * The towers under the crane: parts of different sizes can't be counted together. One looks for a size into which both
 * break, and then it is as with parts of one size.
 */
export const LEVELS = 4;

const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
/** The largest part into which both break. */
export const common = ({ a, b }: TowersTask) => (a.of * b.of) / shared(a.of, b.of);
/** How many such parts each of them has, or null where it doesn't break into them. */
export const cut = ({ a, b }: TowersTask, of: number) => [inParts(a, of), inParts(b, of)] as const;
export function answer(task: TowersTask): Fraction {
  const of = common(task);
  const [p, q] = cut(task, of);
  return fraction((p ?? 0) + (task.does === "add" ? 1 : -1) * (q ?? 0), of);
}
/** The same in the fewest parts, when that is another way to write it. */
export function shorter(task: TowersTask): Fraction | null {
  const sum = answer(task);
  const less = simplest(sum);
  return less.of === sum.of ? null : less;
}

/** How one wrote it down: the two top numbers over what. `loose`: without breaking, everything as it stands. */
export type Reason =
  | { kind: "parts"; n: readonly [number, number]; of: number }
  | { kind: "loose"; n: readonly [number, number]; of: readonly [number, number] };
const rules: PickRules<TowersTask, number, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers,
  right: (task, of) => cut(task, of).every((n) => n !== null),
  reasons(task, random) {
    const of = common(task);
    const [p, q] = cut(task, of);
    const n = [p ?? 0, q ?? 0] as const;
    const right: Reason = { kind: "parts", n, of };
    const all = shuffled<Reason>(
      [
        right,
        { kind: "loose", n: [task.a.n, task.b.n], of: [task.a.of, task.b.of] },
        // The bottom number was changed, and the top ones weren't; or both bottoms were put together.
        n[0] === task.a.n && n[1] === task.b.n
          ? { kind: "parts", n, of: of * 2 }
          : { kind: "parts", n: [task.a.n, task.b.n], of },
      ],
      random,
    );
    return { all, right: all.indexOf(right) };
  },
};
export type State = PickState<TowersTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Towers extends Picks<TowersTask, number, Reason> {
  constructor(o: Options<TowersTask>) {
    super(rules, o);
  }
}
