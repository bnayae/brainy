import { type Item, nameOf, type Use } from "./item";
import { type Course as Climb, climb, draw, drawTest, type How } from "./ladder";

export { enter, helped, LEARNED, missed, needsHelp, PER_TEST, TO_GO_ON, TO_HELP } from "./ladder";

/** The stages of a practice, from much help to none, and the subjects that have a test. */
export const stages = ["count", "rows", "lengths", "corner"] as const satisfies readonly Use[];
export type Stage = (typeof stages)[number];
export type Subject = "rect" | "corner";
export const testOf: Record<Subject, Use> = { rect: "test", corner: "test-corner" };

export type Course = Climb<Stage>;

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

/** Who counts a small floor at once, without the help on it, needs no more of the first two stages. */
export const solved = (c: Course, how: How) => climb(c, how, stages, ["count", "rows"]);
export const pick = (pool: Item[], use: Use, used: Set<string>, random?: () => number, small?: boolean) =>
  draw(pool, use, nameOf, used, random, small);
export const pickTest = (pool: Item[], subject: Subject, used: Set<string>, random?: () => number) =>
  drawTest(pool, testOf[subject], nameOf, used, random);
