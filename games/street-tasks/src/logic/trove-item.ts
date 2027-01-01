import { z } from "@brainy/game-sdk";

/** The field in the snow: so many steps from west to east, and from north to south. */
export const FIELD = { columns: 5, rows: 7 } as const;
/** How far to the east and to the south of the corner in the north and the west. */
const cell = z.tuple([
  z
    .number()
    .int()
    .min(0)
    .max(FIELD.columns - 1),
  z
    .number()
    .int()
    .min(0)
    .max(FIELD.rows - 1),
]);
export type Spot = readonly [column: number, row: number];
const thing = z.enum(["flag", "tent", "sledge"]);
export type Stands = z.infer<typeof thing>;
const common = {
  id: z.string().min(1),
  level: z.number().int().min(0).max(4),
  stands: z.object({ flag: cell, tent: cell, sledge: cell }),
  hidden: cell,
  /** What one reckons from. */
  from: thing,
};
/**
 * `map`: it is marked on the map. `steps`: one is told how many steps to go from something, by the compass. `turned`: it is
 * marked on a map that doesn't have the north at its top, but is turned by so many quarters. `scale`: one is told how long the
 * way is on the map, and how many steps each of its centimetres is. `seen`: one is told in which direction one sees two things.
 */
export const troveTask = z.discriminatedUnion("ask", [
  z.object({ ...common, ask: z.literal("map") }),
  z.object({ ...common, ask: z.literal("steps") }),
  z.object({ ...common, ask: z.literal("turned"), turned: z.number().int().min(1).max(3) }),
  z.object({ ...common, ask: z.literal("scale"), scale: z.number().int().min(2).max(3) }),
  z.object({ ...common, ask: z.literal("seen"), and: thing }),
]);
export type TroveTask = z.infer<typeof troveTask>;
