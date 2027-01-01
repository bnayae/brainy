import { z } from "@brainy/game-sdk";

/** The most rows and columns that find room in the box, so that one still sees every orange. */
export const BOX = { rows: 10, cols: 20 } as const;
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
const rows = z.number().int().min(2).max(BOX.rows);
const cols = z.number().int().min(2).max(BOX.cols);
/** Where the right answer lies among the three, from left to right. */
const place = z.number().int().min(0).max(2);
/**
 * `pack`: so many oranges, and one chooses how many lie in each row. `half`: half as many rows as before. `split`: a large
 * box as ten in each row and the rest. `near`: a box that is a little smaller than a round one.
 */
export const fruitTask = z.discriminatedUnion("ask", [
  z.object({
    ...common,
    ask: z.literal("pack"),
    fruits: z.number().int().min(6).max(81),
    offers: z.tuple([rows, rows, rows]),
  }),
  z.object({
    ...common,
    ask: z.literal("half"),
    rows,
    cols: rows,
    offers: z.tuple([cols, cols, cols]),
  }),
  z.object({ ...common, ask: z.literal("split"), rows, cols: z.number().int().min(12).max(16), place }),
  z.object({ ...common, ask: z.literal("near"), rows, cols: z.number().int().min(7).max(19), place }),
]);
export type FruitTask = z.infer<typeof fruitTask>;
