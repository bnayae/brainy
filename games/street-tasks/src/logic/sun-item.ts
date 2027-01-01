import { z } from "@brainy/game-sdk";

/**
 * How much of the light of the sun comes through the skin, and what it does there. Everything is a share from 0 to 1. It
 * is a picture of what is known and not a measure.
 */
export const sunTask = z
  .object({
    id: z.literal("melanin"),
    /** How much light comes down where the sun is strong, and where it is weak. */
    suns: z.object({ strong: z.number().min(0).max(1), weak: z.number().min(0).max(1) }),
    /** How much of it all the melanin there can be holds back. */
    holds: z.number().min(0).max(1),
    /** From here on there is light enough for vitamin D, and over that too much for folic acid. */
    enough: z.number().min(0).max(1),
    most: z.number().min(0).max(1),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine((t) => t.enough < t.most && t.suns.weak < t.suns.strong);
export type SunTask = z.infer<typeof sunTask>;
