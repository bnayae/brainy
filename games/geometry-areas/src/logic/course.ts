import { type Item, nameOf, type Use } from "./item";

/** The stages of a practice, from much help to none, and the subjects that have a test. */
export const stages = ["count", "rows", "lengths", "corner"] as const satisfies readonly Use[];
export type Stage = (typeof stages)[number];
export type Subject = "rect" | "corner";
export const testOf: Record<Subject, Use> = { rect: "test", corner: "test-corner" };

export const PER_TEST = 5;
/** Four of five shows that it was learned. */
export const LEARNED = 4;
/** So many right in a row without a hint, and one goes on. So many wrong in a row, and it is solved together. */
export const TO_GO_ON = 2;
export const TO_HELP = 2;

export interface Course {
  stage: Stage;
  /** Right in a row without a hint, and wrong in a row. */
  streak: number;
  wrong: number;
  /** How many floors were solved in this stage. */
  solved: number;
  /** For one floor there is the help of the stage before. */
  eased: boolean;
}
export const enter = (stage: Stage): Course => ({ stage, streak: 0, wrong: 0, solved: 0, eased: false });

/** What is on the floor to help with the counting. */
export interface Help {
  /** The tiles are seen, or fade away, or there is only the outline. */
  tiles: "clear" | "fade" | "none";
  /** A tile that is walked on is counted. */
  step: boolean;
  /** A line of light that counts a whole row. */
  line: boolean;
  /** A line of light that divides the floor. */
  split: boolean;
  /** The lengths are written on the sides. */
  lengths: boolean;
}
const help: Record<Stage, Help> = {
  count: { tiles: "clear", step: true, line: false, split: false, lengths: false },
  rows: { tiles: "clear", step: false, line: true, split: false, lengths: true },
  lengths: { tiles: "fade", step: false, line: false, split: false, lengths: true },
  corner: { tiles: "fade", step: false, line: false, split: true, lengths: true },
};
const eased: Record<Stage, Partial<Help>> = {
  count: {},
  rows: { step: true },
  lengths: { tiles: "clear", line: true },
  corner: { tiles: "clear" },
};
export const helpOf = (c: Course): Help => ({ ...help[c.stage], ...(c.eased && eased[c.stage]) });
/** In a test there is only the outline and its lengths. */
export const noHelp: Help = { tiles: "none", step: false, line: false, split: false, lengths: true };

/**
 * After a floor was lit exactly. `alone` is without a hint, and `quick` also without the help on the floor. Who does
 * the first one of a stage like this, and at once, needs no more of it.
 */
export function solved(c: Course, how: { alone: boolean; quick: boolean }): Course | "over" {
  const streak = how.alone && !c.eased ? c.streak + 1 : 0;
  const jump = how.quick && how.alone && !c.solved && !c.wrong && (c.stage === "count" || c.stage === "rows");
  if (streak >= TO_GO_ON || jump) {
    const next = stages[stages.indexOf(c.stage) + 1];
    return next ? enter(next) : "over";
  }
  return { ...c, streak, wrong: 0, solved: c.solved + 1, eased: false };
}
export const missed = (c: Course): Course => ({ ...c, streak: 0, wrong: c.wrong + 1 });
export const needsHelp = (c: Course) => c.wrong >= TO_HELP;
/** After it was solved together: the floor waits, with more help on it. */
export const helped = (c: Course): Course => ({ ...c, wrong: 0, eased: true });

/** A floor that wasn't played yet, until all of them were. The first ones are small. */
export function pick(pool: Item[], use: Use, used: Set<string>, random = Math.random, small = false): Item {
  const mine = pool.filter((t) => t.use === use);
  let free = mine.filter((t) => !used.has(nameOf(t)));
  if (!free.length) {
    for (const t of mine) used.delete(nameOf(t));
    free = mine;
  }
  const sorted = [...free].sort((a, b) => a.w * a.h - b.w * b.h);
  const from = small ? sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 3))) : sorted;
  const got = from[Math.min(from.length - 1, Math.floor(random() * from.length))] as Item;
  used.add(nameOf(got));
  return got;
}
/** The floors of a test, from small to big. */
export const pickTest = (pool: Item[], subject: Subject, used: Set<string>, random = Math.random): Item[] =>
  Array.from({ length: PER_TEST }, () => pick(pool, testOf[subject], used, random)).sort(
    (a, b) => a.w * a.h - b.w * b.h,
  );
