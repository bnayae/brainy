import { z } from "@brainy/game-sdk";

/** The metals of the table, from the one that an acid takes most quickly to the one that it doesn't touch. */
export const METALS = ["Mg", "Zn", "Fe", "Cu", "Au"] as const;
export type Metal = (typeof METALS)[number];
/**
 * How strongly hydrogen comes up from each, from 0 to 1. Magnesium is fast, zinc and iron are slower, and copper and gold
 * give none at all (edu.rsc.org/experiments/microscale-reactions-of-metals-with-acids/509.article).
 */
export const FIZZ: Readonly<Record<Metal, number>> = { Mg: 1, Zn: 0.5, Fe: 0.2, Cu: 0, Au: 0 };
/** Of these one can't tell by the colour which one it is. */
export const GREY = ["Mg", "Zn", "Fe"] as const satisfies readonly Metal[];

/** What makes the foam come up faster, and the same without it. The first of each pair is the faster one. */
export const PAIRS = {
  heat: ["warm", "cold"],
  grain: ["powder", "lump"],
  helper: ["with", "without"],
} as const;
export type Pair = keyof typeof PAIRS;

/** What is asked once one saw it. The right answer is the first of its words (table-words.ts). */
export const WHYS = ["left", "gas", "foam", "helper", "silver", "blue"] as const;
export type Why = (typeof WHYS)[number];

const base = { id: z.string().min(1), level: z.number().int().min(0).max(6) };
const metal = z.enum(METALS);
/** Parts of acid, or below 0 parts of base. */
const bowl = (least: number, most: number) =>
  z
    .number()
    .int()
    .refine((n) => Math.abs(n) >= least && Math.abs(n) <= most, `from ${least} to ${most} parts`);
/**
 * `drops`: one part after the other until nothing is left over. `count`: how many it takes, said before. `before`: what was
 * added is told, and one finds how much there was. `metals`: who reacts most, or not at all. `unknown`: which one it is, by
 * its bubbles. `foam`: which of two is faster. `silver`: which of two grows silver.
 */
export const tableTask = z.discriminatedUnion("ask", [
  z.object({ ...base, ask: z.literal("drops"), bowl: bowl(1, 4) }),
  z.object({ ...base, ask: z.literal("count"), bowl: bowl(2, 5) }),
  z
    .object({
      ...base,
      ask: z.literal("before"),
      /** Parts of base that went in first, and then parts of acid until it was green. */
      base: z.number().int().min(3).max(6),
      acid: z.number().int().min(1).max(3),
    })
    .refine((t) => t.base - t.acid > 0, "there was acid in it"),
  z
    .object({
      ...base,
      ask: z.literal("metals"),
      metals: z.array(metal).min(3).max(4),
      want: z.enum(["most", "none"]),
    })
    .refine((t) => new Set(t.metals).size === t.metals.length, "each metal is there once")
    .refine(
      (t) => t.metals.filter((m) => !FIZZ[m]).length === 1 || t.want === "most",
      "exactly one doesn't react",
    ),
  z.object({ ...base, ask: z.literal("unknown"), metal: z.enum(GREY) }),
  z.object({
    ...base,
    ask: z.literal("foam"),
    pair: z.enum(["heat", "grain", "helper"]),
    why: z.enum(["foam", "helper"]),
  }),
  z.object({ ...base, ask: z.literal("silver"), why: z.enum(["silver", "blue"]) }),
]);
export type TableTask = z.infer<typeof tableTask>;
