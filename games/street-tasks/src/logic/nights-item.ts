import { z } from "@brainy/game-sdk";

/** What a plant needs, each of which one can take away. */
export const NEEDS = ["light", "water", "warm"] as const;
export type Need = (typeof NEEDS)[number];
export const KINDS = ["leafy", "cactus", "papyrus"] as const;
export type Kind = (typeof KINDS)[number];

const base = { id: z.string().min(1), level: z.number().int().min(0).max(4) };
const need = z.enum(NEEDS);
const three = <T extends z.ZodTypeAny>(one: T) => z.tuple([one, one, one]);
const other = (t: { offers: readonly string[] }) => new Set(t.offers).size === 3;
/** One thing that is changed, or two of them at once. */
const change = z.enum(["light", "water", "warm", "light+water", "light+warm", "water+warm"]);
export type Change = z.infer<typeof change>;

/**
 * `change`: what has to be another way in the second pot, to find out about one thing. `fair`: the second pot lacks that
 * and one thing more, which it has to get back. `read`: what one of them lacked, by how it grew. `dose`: how many glasses
 * of water are best. `design`: how many pots one needs to be sure.
 */
export const nightsTask = z.union([
  z
    .object({ ...base, ask: z.literal("change"), about: need, offers: three(change) })
    .refine((t) => other(t) && (t.offers as readonly string[]).includes(t.about), "the one thing is offered"),
  z
    .object({ ...base, ask: z.literal("fair"), about: need, also: need, offers: three(need) })
    .refine((t) => other(t) && t.about !== t.also, "two different things are missing"),
  z.object({ ...base, ask: z.literal("read"), lost: need, offers: three(need) }).refine(other, "all three"),
  z
    .object({ ...base, ask: z.literal("dose"), kind: z.enum(KINDS), offers: three(z.enum(["1", "2", "3"])) })
    .refine(other, "all three"),
  z
    .object({
      ...base,
      ask: z.literal("design"),
      about: need,
      offers: three(z.enum(["1:1", "2:2", "3:3", "0:4", "0:6"])),
    })
    .refine(other, "all three"),
]);
export type NightsTask = z.infer<typeof nightsTask>;
