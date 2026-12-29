import { z } from "@brainy/game-sdk";
import { type Angles, height, kindOf } from "./triangle";

/** The widths of the three houses, left to right. A roof has to fit on them. */
export const HOUSES = [4, 3.6, 6.4] as const;
export const MAX_ROOF = 3;
const MIN_ROOF = 0.9;

const angle = z.number().min(20).max(140);
const thing = z.object({
  /** For a roof: the left and right corners on the house, and then the top. */
  angles: z.tuple([angle, angle, angle]),
  /** How far a statue is turned, in degrees. */
  turn: z.number().min(0).max(359).optional(),
});

/** One task: three triangles, one of each kind, and the kind to look for. */
export const item = z
  .object({
    stage: z.enum(["practice", "test"]),
    stand: z.enum(["roof", "statue"]),
    ask: z.enum(["right", "obtuse", "acute"]),
    things: z.tuple([thing, thing, thing]),
  })
  .refine((t) => t.things.every((x) => sum(x.angles) === 180), "the angles of a triangle add up to 180")
  .refine((t) => new Set(t.things.map((x) => kindOf(x.angles))).size === 3, "one triangle of each kind")
  .refine(
    (t) => t.things.every((x) => kindOf(x.angles) === "right" || Math.abs(Math.max(...x.angles) - 90) >= 15),
    "a triangle that isn't right-angled has to be at least 15 degrees away from it",
  )
  .refine(
    (t) =>
      t.stand === "statue" ||
      t.things.every((x, i) => {
        const h = height(x.angles, HOUSES[i] as number);
        return x.angles[0] <= 90 && x.angles[1] <= 90 && h >= MIN_ROOF && h <= MAX_ROOF;
      }),
    "a roof doesn't fit its house",
  );
export type Item = z.infer<typeof item>;

export const answerOf = (t: Item) => t.things.findIndex((x) => kindOf(x.angles) === t.ask);
/** The same triangle has the same name, however it is turned or mirrored. */
export const nameOf = (angles: readonly number[]) => [...angles].sort((a, b) => a - b).join("-");
const sum = (a: Angles) => a[0] + a[1] + a[2];
