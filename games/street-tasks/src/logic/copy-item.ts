import { z } from "@brainy/game-sdk";

/** How long a strand is that one copies, letter by letter from the right, and how many of its letters one puts there oneself. */
export const copyTask = z.object({
  id: z.literal("copy"),
  long: z.literal(8),
  puts: z.number().int().min(4).max(8),
  /** How many letters are new in everybody, more or less. */
  fresh: z.number().int().positive(),
  sources: z.array(z.string().min(1)).min(1),
});
export type CopyTask = z.infer<typeof copyTask>;
