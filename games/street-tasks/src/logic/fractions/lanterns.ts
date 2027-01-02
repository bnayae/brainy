import { shuffled } from "../ladder";
import { type Kept, keptOf as kept, type Options } from "./flow";
import { type Fraction, fraction, same, simplest } from "./fraction";
import type { LanternsTask } from "./item";
import { type PickRules, type PickState, Picks } from "./picks";
import { lightsIn } from "./written";

/**
 * A rope from 0 to 1, and in the end to 2. Each lantern hangs where its number is, and one hangs another one before them,
 * between them or after them. So one compares, and every number has a place, however it is written.
 */
export const LEVELS = 5;
/** Where a number hangs, in wholes. */
export const placeOf = (text: string) => lightsIn(text) / 100;
/** The gaps in which one can hang it: before the first one, and after each of them. */
export const gaps = ({ hung }: LanternsTask) => Array.from({ length: hung.length + 1 }, (_, i) => i);
/** In which of the gaps it hangs. */
export const gapOf = ({ hung, mine }: LanternsTask) => hung.filter((h) => placeOf(h) < placeOf(mine)).length;
/** Two that hang side by side, and the closer of them shows best why it hangs there. */
export function beside(task: LanternsTask): string {
  const far = (h: string) => Math.abs(placeOf(h) - placeOf(task.mine));
  return task.hung.reduce((a, b) => (far(b) < far(a) ? b : a));
}
/** Whatever it is written as, in parts that one can draw. */
export function partsOf(text: string): Fraction {
  const [n = "", of = ""] = text.split("/");
  if (of) return fraction(Number(n), Number(of));
  const tenths = placeOf(text) * 10;
  return Number.isInteger(tenths)
    ? fraction(tenths, 10)
    : simplest(fraction(Math.round(placeOf(text) * 100), 100));
}
/** All of them from 0 on, when it hangs there too. */
export const inOrder = ({ hung, mine }: LanternsTask) =>
  [...hung, mine].sort((a, b) => placeOf(a) - placeOf(b));

/** A picture of it in parts. Of two that are wrong each shows another number, which one gets to by counting wrong. */
export type Reason = Fraction;
const rules: PickRules<LanternsTask, number, Reason> = {
  levels: LEVELS,
  options: gaps,
  right: (task, gap) => gap === gapOf(task),
  reasons({ mine, most }, random) {
    const right = partsOf(mine);
    const { n, of } = right;
    const fits = (f: Fraction) => f.n > 0 && f.n < f.of * most && f.of > 1 && f.of <= 12 && !same(f, right);
    // What is missing in the place of what is there, one part too many or too few, or the parts in the place of the whole.
    const wrong = [
      fraction(of - n, of),
      fraction(n, of + 1),
      fraction(n + 1, of),
      fraction(n - 1, of),
      fraction(n, of + n),
      fraction(n, of + 2),
    ].filter(fits);
    const others = shuffled(
      wrong.filter((f, i) => wrong.findIndex((g) => same(f, g)) === i).slice(0, 3),
      random,
    ).slice(0, 2);
    const all = shuffled([right, ...others], random);
    return { all, right: all.indexOf(right) };
  },
  example: {
    kind: ({ id }) => id.slice(0, id.indexOf("-")),
    answer: ({ mine }) => mine,
    tells: ({ mine, hung }) => [mine, ...hung.filter((h) => h !== "1/2")],
    size: ({ mine, hung }) => [mine, ...hung].reduce((sum, t) => sum + partsOf(t).of, 0),
    steps: () => [false, false, true, true],
  },
};
export type State = PickState<LanternsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Lanterns extends Picks<LanternsTask, number, Reason> {
  constructor(o: Options<LanternsTask>) {
    super(rules, o);
  }
}

/**
 * What one may find out before one hangs it: when it is a half, that more parts are smaller ones, that parts of one size are
 * only counted, what stands after a point, and when it is more than one whole.
 */
export type Clue = "half" | "size" | "count" | "tenths" | "whole";
export function cluesOf({ level, hung, mine }: LanternsTask): readonly Clue[] {
  if (level === 0) return ["half", "size"];
  if (level === 1)
    return new Set([mine, ...hung].map((t) => partsOf(t).of)).size === 1
      ? ["count", "half"]
      : ["size", "half"];
  if (level === 3) return ["tenths", "half", "size"];
  return level === 4 ? ["whole", "half"] : ["half", "size"];
}
