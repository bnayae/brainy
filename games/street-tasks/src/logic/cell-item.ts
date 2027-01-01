import { z } from "@brainy/game-sdk";

/** The way from a cell to the letters: which chromosomes one can choose, and what in the laboratory each leads to. */
export const cellTask = z
  .object({
    id: z.literal("cell"),
    chromosomes: z
      .array(z.object({ number: z.number().int().min(1).max(22), leads: z.enum(["eyes", "skin", "hair"]) }))
      .length(3),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine((t) => new Set(t.chromosomes.map((c) => c.number)).size === 3, "three different chromosomes");
export type CellTask = z.infer<typeof cellTask>;
