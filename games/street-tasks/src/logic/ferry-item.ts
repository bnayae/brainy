import { z } from "@brainy/game-sdk";

/** The most boats that find room beside each other, and the most that one of them takes. */
export const FERRY = { boats: 6, each: 6, things: 34 } as const;
const offer = z.number().int().min(1).max(40);
/**
 * So many things, and so many for each boat. `boats`: how many boats take all the barrels. `full`: how many of them are full.
 * `rope`: how many boats get their piece of a rope. `last`: how many lie in the last boat. `back`: how many there were, when
 * one sees the boats and what is left.
 */
export const ferryTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    ask: z.enum(["boats", "full", "rope", "last", "back"]),
    things: z.number().int().min(5).max(FERRY.things),
    each: z.number().int().min(2).max(FERRY.each),
    offers: z.tuple([offer, offer, offer]),
  })
  .refine((t) => Math.ceil(t.things / t.each) <= FERRY.boats, "there is room for all the boats")
  .refine((t) => t.ask === "boats" || t.things % t.each > 0, "something is left over when one asks about it");
export type FerryTask = z.infer<typeof ferryTask>;
