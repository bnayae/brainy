import { shuffled } from "../ladder";

/** All whole numbers from one to another. */
export const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

/**
 * What an exercise that is made is called. The ladder reads it: the same one and the same answer don't come again soon,
 * and each kind has its turn.
 */
export const called = (kind: string, numbers: readonly (string | number)[], answer: string | number = "") =>
  `${kind}-${numbers.join("-")}=${answer}`;

/**
 * The right answer and two others, in any order. `mistakes`: what comes out of a real mistake, the most telling ones
 * first. One of the first two is always there, and the other one may be any of them. Null: there aren't two that fit.
 */
export function offersOf(
  right: number,
  mistakes: readonly number[],
  random: () => number,
  fits: (n: number) => boolean,
): [number, number, number] | null {
  const wrong = [...new Set(mistakes)].filter((n) => n !== right && fits(n));
  const [first] = shuffled(wrong.slice(0, 2), random);
  const [other] = shuffled(wrong, random).filter((n) => n !== first);
  if (first === undefined || other === undefined) return null;
  return shuffled([right, first, other], random) as [number, number, number];
}
