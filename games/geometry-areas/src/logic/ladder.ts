/** How one climbs from stage to stage. The same for every place where areas are learned. */

/** Four of five shows that it was learned. */
export const PER_TEST = 5;
export const LEARNED = 4;
/** So many right in a row without a hint, and one goes on. So many wrong in a row, and it is solved together. */
export const TO_GO_ON = 2;
export const TO_HELP = 2;

export interface Course<S extends string> {
  stage: S;
  /** Right in a row without a hint, and wrong in a row. */
  streak: number;
  wrong: number;
  /** How many were solved in this stage. */
  solved: number;
  /** For one of them there is the help of the stage before. */
  eased: boolean;
}
export const enter = <S extends string>(stage: S): Course<S> => ({
  stage,
  streak: 0,
  wrong: 0,
  solved: 0,
  eased: false,
});

/** `alone` is without a hint, and `quick` also without the help on the ground. */
export interface How {
  alone: boolean;
  quick: boolean;
}
/**
 * After one was solved exactly. Whoever does the first one of an easy stage like this, and at once, needs no more of it.
 */
export function climb<S extends string>(
  c: Course<S>,
  how: How,
  stages: readonly S[],
  easy: readonly S[] = [],
): Course<S> | "over" {
  const streak = how.alone && !c.eased ? c.streak + 1 : 0;
  const jump = how.quick && how.alone && !c.solved && !c.wrong && easy.includes(c.stage);
  if (streak >= TO_GO_ON || jump) {
    const next = stages[stages.indexOf(c.stage) + 1];
    return next ? enter(next) : "over";
  }
  return { ...c, streak, wrong: 0, solved: c.solved + 1, eased: false };
}
export const missed = <S extends string>(c: Course<S>): Course<S> => ({
  ...c,
  streak: 0,
  wrong: c.wrong + 1,
});
export const needsHelp = (c: Course<string>) => c.wrong >= TO_HELP;
/** After it was solved together: the same one waits, with more help on it. */
export const helped = <S extends string>(c: Course<S>): Course<S> => ({ ...c, wrong: 0, eased: true });

interface Task {
  use: string;
  w: number;
  h: number;
}
const bySize = (a: Task, b: Task) => a.w * a.h - b.w * b.h;
/** One that wasn't played yet, until all of them were. The first ones are small. `taken` never comes, even then. */
export function draw<T extends Task>(
  pool: T[],
  use: T["use"],
  nameOf: (t: T) => string,
  used: Set<string>,
  random = Math.random,
  small = false,
  taken: T[] = [],
): T {
  // The same one in a mirror is the same one too.
  const there = new Set(taken.map(nameOf));
  const mine = pool.filter((t) => t.use === use && !there.has(nameOf(t)));
  let free = mine.filter((t) => !used.has(nameOf(t)));
  if (!free.length) {
    for (const t of mine) used.delete(nameOf(t));
    free = mine;
  }
  const sorted = [...free].sort(bySize);
  const from = small ? sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 3))) : sorted;
  const got = from[Math.min(from.length - 1, Math.floor(random() * from.length))] as T;
  used.add(nameOf(got));
  return got;
}
/** The tasks of a test, from small to big. */
export const drawTest = <T extends Task>(
  pool: T[],
  use: T["use"],
  nameOf: (t: T) => string,
  used: Set<string>,
  random = Math.random,
): T[] => {
  const all: T[] = [];
  while (all.length < PER_TEST) all.push(draw(pool, use, nameOf, used, random, false, all));
  return all.sort(bySize);
};
