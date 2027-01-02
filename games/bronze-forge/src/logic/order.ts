import { z } from "@brainy/game-sdk";
import { metals } from "./alloy";

const line = z.string().min(2).max(140);
const count = z.number().int().min(1);
/** Three ways to say why it worked, and one of them is right. Each of the others says what is wrong with it. */
export const why = z
  .object({
    ask: line,
    reasons: z
      .array(
        z.object({
          text: line,
          /** What is in its circle: the name of a drawing (view/reasons.ts), or what is written there, such as 4 × 9 or 1/10. */
          draw: z.string().min(1).max(20),
          right: z.literal(true).optional(),
          tell: line,
        }),
      )
      .length(3),
  })
  .refine((w) => w.reasons.filter((r) => r.right).length === 1, "exactly one reason is right");
export const plates = ["foot", "shin", "thigh", "belly", "shoulder", "upper", "fore", "face"] as const;
export type Plate = (typeof plates)[number];

/**
 * Something that Hephaestus asks for. The first eight finish the giant, and the rest are made while one plays (made.ts): a
 * plate, a question of a test, or a thing of another material.
 */
export const order = z
  .object({
    id: z.string(),
    use: z.enum(["build", "test", "thing"]),
    plate: z.enum(plates).optional(),
    /** The card that comes when it was understood. */
    card: z.string().optional(),
    /** The name of the plate, as in "the plate for the shin". */
    name: line,
    /** What is given. The other numbers are up to whoever casts. */
    ask: z.object({ base: count.optional(), extra: count.optional(), total: count.optional() }),
    say: line,
    /** Which bar is which. It comes before the first plate, and then the parts are given. */
    know: z
      .array(
        z
          .object({
            ask: line,
            of: z.array(z.enum(metals)).min(2),
            right: z.enum(metals),
            scale: z.literal(true).optional(),
            tell: line,
          })
          .refine((k) => k.of.includes(k.right), "the right one is among them"),
      )
      .optional(),
    /** Before the parts one finds out with two plates why a plate is hammered. */
    trial: z.literal(true).optional(),
    hints: z.array(line).max(2),
    /** The bars lie in sets of ten, so that the ratio is seen. */
    sets: z.boolean(),
    why: why.optional(),
    /** What is tried with the thing once it was made: which of `thing.tries` of its material, in order. */
    tries: z.array(z.number().int().min(0)).optional(),
    /** Its why fits every other plate too. */
    always: z.literal(true).optional(),
  })
  .refine((o) => Object.keys(o.ask).length === 1, "one number is given")
  .refine((o) => (o.use === "build") === !!o.plate, "only what goes onto the giant is a plate")
  .refine((o) => (o.use === "test") === !o.why, "whatever isn't a test comes with a why");
export type Order = z.infer<typeof order>;
