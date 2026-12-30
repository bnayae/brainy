import { z } from "@brainy/game-sdk";

export const question = z
  .object({
    ask: z.string().min(1).max(120),
    options: z.array(z.string().min(1).max(60)).min(2).max(4),
    /** Which option is right, counted from 0. */
    answer: z.number().int().min(0),
  })
  .refine((q) => q.answer < q.options.length, "answer points at an option that doesn't exist")
  .refine((q) => new Set(q.options).size === q.options.length, "two options are the same");
export type Question = z.infer<typeof question>;
