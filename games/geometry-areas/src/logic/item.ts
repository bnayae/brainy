import { z } from "@brainy/game-sdk";
import { area, around, type Floor, TEN, turnsFor } from "./floor";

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
export const item = z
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
export type Item = z.infer<typeof item>;
export type Use = Item["use"];

/** The same floor has the same name, also when it is turned or mirrored. */
export const nameOf = ({ w, h, cut }: Floor) => {
  const one = cut ? `${w}x${h}-${cut.w}x${cut.h}` : `${w}x${h}`;
  const two = cut ? `${h}x${w}-${cut.h}x${cut.w}` : `${h}x${w}`;
  return [one, two].sort()[0] as string;
};
