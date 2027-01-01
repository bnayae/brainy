import { z } from "@brainy/game-sdk";

/**
 * One top of an island. Where it stands, from -1 to 1 to the right and towards whoever looks, how many lines high it is, and how
 * far it is from there to the sea: to the left, to the right, and to both other sides.
 */
const top = z.object({
  x: z.number().min(-1).max(1),
  z: z.number().min(-1).max(1),
  high: z.number().min(1).max(5.6),
  left: z.number().positive(),
  right: z.number().positive(),
  deep: z.number().positive(),
});
export type Top = z.infer<typeof top>;
const island = z.array(top).min(1).max(3);
export type Island = z.infer<typeof island>;
/** In what the other island is unlike the one that is there. */
const unlike = z.enum(["tops", "high", "steep"]);
export type Unlike = z.infer<typeof unlike>;
const others = z.tuple([z.object({ tops: island, unlike }), z.object({ tops: island, unlike })]);
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4), tops: island };
/** How many metres there are from one line to the next. */
const metres = z.union([z.literal(50), z.literal(100), z.literal(200), z.literal(250), z.literal(500)]);
/**
 * `shape`: one sees an island, and finds its map. `steep`: two ways go up, and one says on a map which of them is steeper.
 * `climb`: how high the flag stands. `sea`: the sea rises, and one says how many islands are left. `side`: one sees a map, and
 * finds how it looks from the side. `spot`: where the one that is meant lies among the three.
 */
export const heightsTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("shape"), others, spot: z.number().int().min(0).max(2) }),
  z.object({ ...common, ask: z.literal("steep"), ways: z.tuple([z.number(), z.number()]) }),
  z.object({
    ...common,
    ask: z.literal("climb"),
    way: z.number(),
    line: z.number().int().min(2).max(5),
    metres,
    offers: z.tuple([z.number(), z.number(), z.number()]),
  }),
  z.object({ ...common, ask: z.literal("sea"), up: z.number().int().min(2).max(4), metres }),
  z.object({ ...common, ask: z.literal("side"), others, spot: z.number().int().min(0).max(2) }),
]);
export type HeightsTask = z.infer<typeof heightsTask>;
