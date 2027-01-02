import { z } from "@brainy/game-sdk";

/** A living thing: where it grows on the tree of life, from the root on, and what one sees of it that may mislead. */
const being = z.object({
  id: z.string().min(1),
  branch: z.array(z.string().min(1)),
  looks: z.enum(["swims", "flies"]).optional(),
});
/**
 * One protein that all of them have, and at how many places it differs between every two. Only how many is kept, and not
 * which: one compares numbers here.
 */
export const kinTask = z
  .object({
    id: z.string().min(1),
    /** So many links of it are compared. A chain may be a little longer, and what is longer isn't counted. */
    places: z.number().int().positive(),
    beings: z.array(being).min(3),
    /** A row for each of them, in the same order. */
    differ: z.array(z.array(z.number().int().nonnegative())),
    /** Where this is written. */
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine((t) => new Set(t.beings.map((b) => b.id)).size === t.beings.length, "each of them once")
  .refine(
    (t) => t.differ.length === t.beings.length && t.differ.every((row) => row.length === t.beings.length),
    "a number for every two",
  )
  .refine(
    (t) => t.differ.every((row, i) => row.every((n, k) => n === t.differ[k]?.[i] && (i === k) === !n)),
    "the same from both sides, and none only to itself",
  );
export type KinTask = z.infer<typeof kinTask>;
export type Being = KinTask["beings"][number];
