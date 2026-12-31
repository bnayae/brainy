import { z } from "@brainy/game-sdk";
import { area, around, type Floor, TEN, turnsFor } from "./floor";
import { kindOf, kinds, laid, missOf, area as spread } from "./shapes";

const long = z.number().int().min(2).max(9);
/** The stage has no room for a longer side. */
const longest = z.number().int().min(2).max(12);
export const MOST_TURNS = 12;
/**
 * What a floor is for. count, rows, edge and lengths are the same subject with less and less help. In big one side is
 * longer than ten, corner is a floor with a missing corner, and the tests have floors of their own.
 */
export const uses = [
  "count",
  "rows",
  "edge",
  "lengths",
  "big",
  "corner",
  "test",
  "test-big",
  "test-corner",
] as const;
/** The most tiles of a floor. */
const most: Partial<Record<(typeof uses)[number], number>> = {
  count: 20,
  rows: 36,
  corner: 60,
  "test-corner": 60,
};

/** One floor. The numbers that a mistake leads to are never the answer, or a wrong way would look right. */
const floor = z
  .object({
    use: z.enum(uses),
    w: longest,
    h: long,
    cut: z.object({ w: long, h: long, side: z.enum(["left", "right"]) }).optional(),
  })
  .refine(
    (t) => !!t.cut === t.use.endsWith("corner"),
    "a floor with a missing corner belongs to its own stage and test",
  )
  .refine(
    (t) => !t.cut || (t.w - t.cut.w >= 2 && t.h - t.cut.h >= 2),
    "every part is at least two tiles wide",
  )
  .refine((t) => area(t) !== around(t), "the area can't be the same number as the way around")
  .refine((t) => area(t) !== t.w + t.h, "the area can't be the same number as both sides together")
  .refine(
    (t) => t.w > TEN === t.use.endsWith("big"),
    "a side longer than ten belongs to its own stage and test",
  )
  .refine((t) => turnsFor(area(t)) <= MOST_TURNS, "too many turns of the watch for one floor")
  .refine((t) => area(t) <= (most[t.use] ?? 99), "too many tiles for this stage");

/** What a shape is for: each kind has a stage of its own, and the test has shapes of all kinds. */
const shaped = [...kinds, "test-shapes"] as const;
const side = z.number().int().min(0).max(12);
/** One shape with sides that lean. */
const shape = z
  .object({ use: z.enum(shaped), w: longest, h: long, top: side, lean: z.number().int().min(-9).max(12) })
  .strict()
  .refine((t) => t.use === "test-shapes" || t.use === kindOf(t), "every kind belongs to its own stage")
  .refine(
    (t) => (t.top === t.w ? t.lean !== 0 && Math.abs(t.lean) < t.w : t.lean >= 0 && t.lean + t.top <= t.w),
    "the far side is over the near one, or leans less than the near one is long",
  )
  .refine((t) => laid(t).floor.w <= 12, "the twin has no room on the stage")
  .refine((t) => Number.isInteger(spread(t)), "the area is a whole number")
  .refine((t) => turnsFor(spread(t)) <= MOST_TURNS, "too many turns of the watch for one shape")
  .refine(
    (t) => [t.w + t.h, t.w + t.h + t.top, 2 * (t.w + t.h)].every((n) => n !== spread(t)),
    "the area can't be the same number as sides that are added",
  )
  .refine((t) => missOf(t, spread(t)) === null, "the area is right");
export type ShapeItem = z.infer<typeof shape>;
export type FloorItem = z.infer<typeof floor>;
export const item = z.union([floor, shape]);
export type Item = FloorItem | ShapeItem;
export type Use = Item["use"];
export const isShape = (t: object): t is ShapeItem => "top" in t;

/** The same floor has the same name, also when it is turned or mirrored. */
export const nameOf = (t: Item) => {
  // The same shape in a mirror is the same one too.
  if (isShape(t)) {
    const { w, h, top, lean } = t;
    return `${w}-${top}x${h}/${top === w ? Math.abs(lean) : Math.min(lean, w - top - lean)}`;
  }
  const { w, h, cut }: Floor = t;
  const one = cut ? `${w}x${h}-${cut.w}x${cut.h}` : `${w}x${h}`;
  const two = cut ? `${h}x${w}-${cut.h}x${cut.w}` : `${h}x${w}`;
  return [one, two].sort()[0] as string;
};
