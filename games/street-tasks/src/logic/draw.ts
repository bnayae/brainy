import { shuffled } from "./ladder";

// Exercises that nobody wrote ahead: each of them is drawn when it begins, out of numbers that fit its level.

/** From 0 up to 1, as `Math.random` gives it. */
export type Random = () => number;
/** A whole number from `a` to `b`, both of them too. */
export const int = (random: Random, a: number, b: number) => a + Math.floor(random() * (b - a + 1));
export const one = <V>(random: Random, all: readonly V[]): V =>
  all[Math.min(all.length - 1, Math.floor(random() * all.length))] as V;

/**
 * The right number and two wrong ones, in any order. `slips`: what comes out for somebody who goes wrong in a way that one
 * does go wrong here. One of them is always there, when there is one, and what is missing is right beside the right one.
 */
export function offered(
  random: Random,
  right: number,
  slips: readonly number[],
  { most, fits = () => true }: { most: number; fits?: (n: number) => boolean },
): [number, number, number] {
  const may = (n: number) => Number.isInteger(n) && n > 0 && n <= most && n !== right && fits(n);
  const close = [1, -1, 2, -2, 3, -3, 4, -4].map((d) => right + d).filter(may);
  const wrong = [...new Set(slips.filter(may))];
  const [first = close[0]] = shuffled(wrong, random);
  // The second one is beside it, or another slip.
  const rest = [...new Set([...shuffled([...wrong, ...close.slice(0, 2)], random), ...close])];
  const second = rest.find((n) => n !== first);
  return shuffled([right, first ?? right, second ?? right], random) as [number, number, number];
}
/** Draws until it is as it should be. `draw` gives null when the numbers don't go together. */
export function until<V>(draw: () => V | null): V {
  for (let i = 0; i < 4000; i++) {
    const it = draw();
    if (it !== null) return it;
  }
  throw new Error("No exercise fits");
}
/** From the third level on, one of so many is of an earlier kind, so that one never knows what comes. */
const EARLIER = 4;
export const kindAt = <K>(random: Random, kinds: readonly K[], level: number): K =>
  level > 1 && random() < 1 / EARLIER ? one(random, kinds.slice(1, level)) : (kinds[level] as K);

/** So many of them that are remembered don't come again. */
export const MADE = 12;
/** One that wasn't there lately. */
export function fresh<Task extends { id: string }>(make: () => Task, lately: readonly string[]): Task {
  let task = make();
  for (let i = 0; i < 60 && lately.includes(task.id); i++) task = make();
  return task;
}
