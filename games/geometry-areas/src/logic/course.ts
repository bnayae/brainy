import { type Item, nameOf, type Use } from "./item";
import { type Course as Climb, climb, draw, drawTest, type How } from "./ladder";

export { enter, helped, LEARNED, missed, needsHelp, PER_TEST, TO_GO_ON, TO_HELP } from "./ladder";

/** The stages of a practice, from much help to none, and the subjects that have a test. */
export const stages = ["count", "rows", "edge", "lengths", "big", "corner"] as const satisfies readonly Use[];
export type Stage = (typeof stages)[number];
export type Subject = "rect" | "big" | "corner";
export const testOf: Record<Subject, Use> = { rect: "test", big: "test-big", corner: "test-corner" };

export type Course = Climb<Stage>;

/** What is on the floor to help with the counting. */
export interface Help {
  /**
   * All of the tiles are seen, or only a row and a column of them, or they fade away, or there is only the outline from
   * the start.
   */
  tiles: "clear" | "edge" | "fade" | "none";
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
  edge: { tiles: "edge", step: false, line: false, split: false, lengths: false },
  lengths: { tiles: "fade", step: false, line: false, split: false, lengths: true },
  big: { tiles: "fade", step: false, line: false, split: true, lengths: true },
  corner: { tiles: "fade", step: false, line: false, split: true, lengths: true },
};
const eased: Record<Stage, Partial<Help>> = {
  count: {},
  rows: { step: true },
  edge: { tiles: "clear", line: true },
  lengths: { tiles: "clear", line: true },
  big: { tiles: "clear" },
  corner: { tiles: "clear" },
};
/** After a mistake one row and one column are back, and after it was solved together all of the tiles are. */
export const helpOf = (c: Course): Help => {
  const own = help[c.stage];
  if (c.eased) return { ...own, ...eased[c.stage] };
  return c.wrong && own.tiles === "fade" ? { ...own, tiles: "edge" } : own;
};
/** What is told is also seen: all of the tiles are back. */
export const seen = (h: Help): Help => ({ ...h, tiles: "clear" });
/** In a test there is only the outline and its lengths. */
export const noHelp: Help = { tiles: "none", step: false, line: false, split: false, lengths: true };

/** Who solves the first floor at once, without the help on it, needs no more of the stages with tiles. */
export const solved = (c: Course, how: How) => climb(c, how, stages, ["count", "rows", "edge"]);
export const pick = (pool: Item[], use: Use, used: Set<string>, random?: () => number, small?: boolean) =>
  draw(pool, use, nameOf, used, random, small);
export const pickTest = (pool: Item[], subject: Subject, used: Set<string>, random?: () => number) =>
  drawTest(pool, testOf[subject], nameOf, used, random);
