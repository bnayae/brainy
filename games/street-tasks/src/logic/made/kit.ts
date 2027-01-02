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

/** One of them, by chance. */
export const one = <V>(all: readonly V[], random: () => number): V =>
  all[Math.floor(random() * all.length)] as V;

/** So many that are unlike each other, where there are too many to go over all of them. What doesn't fit isn't made. */
export function several<Task extends { id: string }>(many: number, make: () => Task | null): Task[] {
  const all = new Map<string, Task>();
  for (let i = 0; i < many * 200 && all.size < many; i++) {
    const task = make();
    if (task) all.set(task.id, task);
  }
  return [...all.values()];
}

/**
 * The right one and two others that lie well together, such as three lines on a map. `telling`: what comes out of a real
 * mistake. One of them is there whenever it fits.
 */
export function together<V>(
  right: V,
  telling: readonly V[],
  rest: readonly V[],
  random: () => number,
  fits: (three: readonly V[]) => boolean,
): V[] | null {
  const others = [...new Set([...telling, ...rest])].filter((v) => v !== right);
  for (const a of shuffled([...new Set(telling)], random).concat(shuffled(others, random)))
    for (const b of shuffled(others, random)) {
      // `telling` may hold the right one.
      if (a === b || a === right) continue;
      const three = [right, a, b];
      if (fits(three)) return shuffled(three, random);
    }
  return null;
}
