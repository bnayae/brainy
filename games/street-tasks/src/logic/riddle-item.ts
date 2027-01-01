import { z } from "@brainy/game-sdk";

/** What a line of the riddle adds up: pictures of the café, and later letters. */
export const SIGNS = ["cup", "cookie", "cone", "x", "y"] as const;
export type Sign = (typeof SIGNS)[number];
/** How many of the first and of the second one are in a line. Less than zero: so many are taken away. */
export type Line = readonly [first: number, second: number];

const many = z.number().int().min(-2).max(3);
const line = z.tuple([many, many]);
/** Two lines on a board, and one of the two things that they are about is asked for. */
export const riddleTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    signs: z.tuple([z.enum(SIGNS), z.enum(SIGNS)]),
    values: z.tuple([z.number().int().min(1).max(40), z.number().int().min(1).max(40)]),
    lines: z.tuple([line, line]),
    asks: z.union([z.literal(0), z.literal(1)]),
  })
  .refine((t) => t.signs[0] !== t.signs[1], "two different things")
  .refine(({ lines: [[a, b], [c, d]] }) => a * d !== b * c, "there is one answer, and no other")
  .refine(
    (t) => t.lines.every((l) => l[0] * t.values[0] + l[1] * t.values[1] > 0),
    "what comes out is more than zero",
  );
export type RiddleTask = z.infer<typeof riddleTask>;
