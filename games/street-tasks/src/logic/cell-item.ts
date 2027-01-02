import { z } from "@brainy/game-sdk";

/** What in the laboratory a chromosome leads to. */
const LEADS = ["eyes", "skin", "hair"] as const;
/**
 * The way from a cell to the letters: the chromosomes that hold a letter of the laboratory, and what each leads to. Every time
 * one goes in there are three of them, one for each thing.
 */
export const cellTask = z
  .object({
    id: z.literal("cell"),
    chromosomes: z.array(z.object({ number: z.number().int().min(1).max(22), leads: z.enum(LEADS) })).min(3),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine(
    (t) => new Set(t.chromosomes.map((c) => c.number)).size === t.chromosomes.length,
    "each of them once",
  )
  .refine((t) => LEADS.every((l) => t.chromosomes.some((c) => c.leads === l)), "one for each thing");
export type CellTask = z.infer<typeof cellTask>;
