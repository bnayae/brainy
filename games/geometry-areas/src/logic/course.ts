import { type Item, nameOf, type Use } from "./item";
import { type Course as Climb, climb, draw, drawTest, type How } from "./ladder";
import { kinds, type ShapeKind } from "./shapes";

export { enter, helped, LEARNED, missed, needsHelp, PER_TEST, TO_GO_ON, TO_HELP } from "./ladder";

/** The stages of a practice, from much help to none, and the subjects that have a test. */
const floors = ["count", "rows", "edge", "lengths", "big", "corner"] as const satisfies readonly Use[];
/** First everything that is made of rectangles, and then what becomes a rectangle when one moves or adds a part. */
export const stages = [...floors, ...kinds] as const satisfies readonly Use[];
export const chapters: readonly (readonly Stage[])[] = [floors, kinds];
export type FloorStage = (typeof floors)[number];
export type Stage = (typeof stages)[number];
export type Subject = "rect" | "big" | "corner" | "shapes";
export const testOf: Record<Subject, Use> = {
  rect: "test",
  big: "test-big",
  corner: "test-corner",
  shapes: "test-shapes",
};
export const isKind = (stage: Stage): stage is ShapeKind => (kinds as readonly Stage[]).includes(stage);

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
  /** What makes a shape that one knows: a twin that comes, or a part that goes to the other side. */
  move: "twin" | "shift" | null;
  /** Also the length of a side that leans is written, and one has to know that it isn't needed. */
  all: boolean;
}
const plain = { move: null, all: false };
const shape = { step: false, line: false, split: false, lengths: true };
const help: Record<Stage, Help> = {
  count: { tiles: "clear", step: true, line: false, split: false, lengths: false, ...plain },
  rows: { tiles: "clear", step: false, line: true, split: false, lengths: true, ...plain },
  edge: { tiles: "edge", step: false, line: false, split: false, lengths: false, ...plain },
  lengths: { tiles: "fade", step: false, line: false, split: false, lengths: true, ...plain },
  big: { tiles: "fade", step: false, line: false, split: true, lengths: true, ...plain },
  corner: { tiles: "fade", step: false, line: false, split: true, lengths: true, ...plain },
  half: { ...shape, tiles: "clear", move: "twin", all: false },
  slant: { ...shape, tiles: "clear", move: "shift", all: false },
  triangle: { ...shape, tiles: "fade", move: "twin", all: true },
  trapezoid: { ...shape, tiles: "fade", move: "twin", all: true },
};
const eased: Record<FloorStage, Partial<Help>> = {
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
  // The first of a kind has its tiles, and then one calculates. After a mistake they are back.
  if (isKind(c.stage)) {
    const back = c.eased || !!c.wrong;
    return { ...own, tiles: back ? "clear" : c.solved ? "fade" : own.tiles, all: own.all || !!c.solved };
  }
  if (c.eased) return { ...own, ...eased[c.stage] };
  return c.wrong && own.tiles === "fade" ? { ...own, tiles: "edge" } : own;
};
/** What is told is also seen: all of the tiles are back. */
export const seen = (h: Help): Help => ({ ...h, tiles: "clear" });
/** In a test there is only the outline and its lengths. */
export const noHelp: Help = { ...shape, tiles: "none", move: null, all: true };

/** Who solves the first floor at once, without the help on it, needs no more of the stages with tiles. */
export const solved = (c: Course, how: How) => climb(c, how, stages, ["count", "rows", "edge"]);
export const pick = (pool: Item[], use: Use, used: Set<string>, random?: () => number, small?: boolean) =>
  draw(pool, use, nameOf, used, random, small);
export const pickTest = (pool: Item[], subject: Subject, used: Set<string>, random?: () => number) =>
  drawTest(pool, testOf[subject], nameOf, used, random);
