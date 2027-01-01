import { z } from "@brainy/game-sdk";

/** How many floors the house has, and how many windows there are on each. */
export const SIDE = 10;
const side = z.number().int().min(1).max(SIDE);
/** Every floor and column that come to a number, inside the house. */
export const homes = (n: number): [floors: number, columns: number][] =>
  Array.from({ length: SIDE }, (_, i) => i + 1)
    .filter((r) => n % r === 0 && n / r <= SIDE)
    .map((r) => [r, n / r]);

/**
 * So many windows to light. `light`: in any way that works. `floors`: the floors are given, and the columns are looked for.
 * `everywhere`: all the places of a number.
 */
export const timesTask = z
  .object({
    id: z.string().min(1),
    level: z.number().int().min(0).max(4),
    ask: z.enum(["light", "floors", "everywhere"]),
    windows: z.number().int().min(4).max(100),
    floors: side.optional(),
  })
  .refine((t) => homes(t.windows).length > 0, "the house has room for it")
  .refine(
    (t) => (t.ask === "floors") === (t.floors !== undefined),
    "the floors are given only when they are asked with",
  )
  .refine(
    (t) => !t.floors || homes(t.windows).some(([r]) => r === t.floors),
    "it comes out whole on those floors",
  )
  .refine((t) => t.ask !== "everywhere" || homes(t.windows).length > 2, "a number with several places");
export type TimesTask = z.infer<typeof timesTask>;
