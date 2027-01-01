import { z } from "@brainy/game-sdk";

/** So many jets stand beside each other, and so far one asks when one looks for the rule. */
export const JETS = { row: 5, far: 10, most: 60 } as const;
const high = z.number().int().min(1).max(JETS.most);
/**
 * Numbers in a row, each of them as high as its jet. `add`: each is so much more than the one before, or less. `times`: so
 * many times as much. `grow`: what is added grows by `more` each time. `ask`: how high the last one is, one in the middle,
 * or the tenth one, for which one chooses a way to reckon it.
 */
export const jetsTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    ask: z.enum(["next", "gap", "far"]),
    how: z.enum(["add", "times", "grow"]),
    start: high,
    by: z
      .number()
      .int()
      .min(-12)
      .max(12)
      .refine((n) => n !== 0),
    more: z.number().int().min(1).max(3).default(1),
    /** Which one is asked about in the middle, counted from 0. */
    gap: z.number().int().min(1).max(3).default(2),
    /** Heights, and for the tenth one the ways to reckon it. */
    offers: z.union([
      z.tuple([high, high, high]),
      z.tuple([
        z.enum(["steps", "times", "none", "over"]),
        z.enum(["steps", "times", "none", "over"]),
        z.enum(["steps", "times", "none", "over"]),
      ]),
    ]),
  })
  .refine((t) => (t.ask === "far") === (typeof t.offers[0] === "string"), "ways only for the tenth one")
  .refine((t) => t.ask !== "far" || (t.how === "add" && t.by > 0), "a rule for what grows evenly");
export type JetsTask = z.infer<typeof jetsTask>;
export type Way = "steps" | "times" | "none" | "over";
