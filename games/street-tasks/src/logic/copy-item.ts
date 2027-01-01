import { z } from "@brainy/game-sdk";

/** Strands that one copies, letter by letter from the right, and how many of their letters one puts there oneself. */
export const copyTask = z
  .object({
    id: z.literal("copy"),
    strands: z.array(z.string().regex(/^[ATGC]{8}$/)).min(2),
    puts: z.number().int().min(4).max(8),
    /** How many letters are new in everybody, more or less. */
    fresh: z.number().int().positive(),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine(
    (t) => t.strands.every((s) => new Set(s.slice(0, t.puts)).size === 4),
    "one needs each of the four letters",
  );
export type CopyTask = z.infer<typeof copyTask>;
