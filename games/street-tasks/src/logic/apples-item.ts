import { z } from "@brainy/game-sdk";

/** The most apples that find room in the box, so that one still sees each of them. */
export const APPLES = 60;
const many = z.number().int().min(1).max(APPLES);
const ask = z.enum(["take", "ten", "took", "rows", "near"]);
/**
 * There were `from` apples and the monkey took `take`. `take`: no more than ten. `ten`: down over the ten. `took`: one knows
 * how many are left, and looks for how many it took. `rows`: whole tens. `near`: a little less than whole tens.
 */
export const applesTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    ask,
    from: many,
    take: many,
    offers: z.tuple([many, many, many]),
  })
  .refine(({ from, take }) => take < from, "nothing would be left");
export type ApplesTask = z.infer<typeof applesTask>;
export type AppleAsk = z.infer<typeof ask>;
