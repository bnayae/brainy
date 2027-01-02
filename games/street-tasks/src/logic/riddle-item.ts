import { z } from "@brainy/game-sdk";

/** What a line adds up: pictures of the café, and the fruit of the riddles that the help explains. */
export const SIGNS = ["cup", "cookie", "apple", "pear"] as const;
export type Sign = (typeof SIGNS)[number];
/** How many of the first and of the second one are in a line. */
export type Line = readonly [first: number, second: number];

const many = z.number().int().min(0).max(3);
const line = z.tuple([many, many]);
const worth = z.number().int().min(1).max(40);
const pair = z.tuple([worth, worth]);
const two = z.tuple([z.enum(SIGNS), z.enum(SIGNS)]);
/** Two lines on a board. They are always the same, and what each thing is worth is different every time. */
export const riddleTask = z
  .object({
    id: z.string().min(1),
    signs: two,
    /** What stands in the place of the two in the riddle that the help works out. */
    shows: two,
    lines: z.tuple([line, line]),
    asks: z.union([z.literal(0), z.literal(1)]),
    /** The least and the most that each of the two is worth, so that one is about as hard as another. */
    least: pair,
    most: pair,
  })
  .refine((t) => new Set([...t.signs, ...t.shows]).size === 4, "four different things")
  .refine(({ lines: [[a, b], [c, d]] }) => a * d !== b * c, "there is one answer, and no other")
  .refine((t) => t.lines.some(([a, b]) => !a || !b), "one line is enough to begin with")
  .refine((t) => t.lines.every((l) => l[t.asks] < 2), "what is asked for stands there once")
  .refine((t) => t.least.every((v, i) => v < (t.most[i] ?? 0)), "there is more than one of them");
export type RiddleTask = z.infer<typeof riddleTask>;
