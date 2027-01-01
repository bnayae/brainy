import { type Course as Climb, draw, drawTest, enter } from "../ladder";
import type { Field } from "./field";
import { type FieldItem, nameOf, type Use } from "./item";

/** The stages of a practice: trees first, then the tractor, and at the end a triangle that takes two halves. */
export const stages = ["half", "road", "cross", "peak"] as const satisfies readonly Use[];
export type Stage = (typeof stages)[number];
export type Course = Climb<Stage>;
export type Subject = "trees" | "roads";
export const testOf: Record<Subject, Use> = { trees: "test-trees", roads: "test-roads" };

/** What is on the field to help with the counting. */
export interface Help {
  /** The beds are seen, or fade away, or there is only the outline. */
  beds: "clear" | "fade" | "none";
  /** What is behind the trees can be folded over what is in front of them, and it is the same. */
  fold: boolean;
  /** What the roads left can be pushed together, and it is one rectangle. */
  join: boolean;
}
const help: Record<Stage, Help> = {
  half: { beds: "clear", fold: true, join: false },
  road: { beds: "clear", fold: false, join: true },
  cross: { beds: "fade", fold: false, join: true },
  peak: { beds: "fade", fold: true, join: false },
};
/** The second field of a stage comes without its beds, so one has to calculate. After a mistake they are back. */
export const helpOf = (c: Course): Help => {
  const own = help[c.stage];
  return { ...own, beds: c.eased || c.wrong ? "clear" : c.solved ? "fade" : own.beds };
};
export const seen = (h: Help): Help => ({ ...h, beds: "clear" });
export const noHelp: Help = { beds: "none", fold: false, join: false };
/** The one rectangle that is left when the parts are pushed together. */
export const joined = ({ w, h, down, across }: Field) => ({
  w: w - (down === undefined ? 0 : 1),
  h: h - (across === undefined ? 0 : 1),
});

/** Every kind of field comes twice at most, and then something new comes. Who wants more plays the same one again. */
export const TIMES = 2;
export function solved(c: Course): Course | "over" {
  if (c.solved + 1 < TIMES) return { ...c, streak: 0, wrong: 0, solved: c.solved + 1, eased: false };
  const next = stages[stages.indexOf(c.stage) + 1];
  return next ? enter(next) : "over";
}
export const pick = (
  pool: FieldItem[],
  use: Use,
  used: Set<string>,
  random?: () => number,
  small?: boolean,
) => draw(pool, use, nameOf, used, random, small);
export const pickTest = (pool: FieldItem[], subject: Subject, used: Set<string>, random?: () => number) =>
  drawTest(pool, testOf[subject], nameOf, used, random);
