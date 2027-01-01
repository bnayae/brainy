import { z } from "@brainy/game-sdk";
import { inParts } from "./fraction";

const fraction = z
  .object({ n: z.number().int().min(1).max(24), of: z.number().int().min(2).max(24) })
  .strict();
const common = { id: z.string().min(1), level: z.number().int().min(0).max(4) };

/** A fraction of the fountain to flood, or to leave dry. So many parts are wet when it begins. */
export const fountainTask = z
  .object({
    ...common,
    at: z.literal("fountain"),
    ask: fraction,
    dry: z.boolean().default(false),
    wet: z.number().int().min(0).max(7),
  })
  .refine(({ ask }) => ask.n < ask.of && inParts(ask, 8) !== null, "it can be shown in eighths")
  .refine(({ ask, dry, wet }) => {
    const many = inParts(ask, 8) ?? 0;
    return wet !== (dry ? 8 - many : many);
  }, "it isn't done already when it begins");
export type FountainTask = z.infer<typeof fountainTask>;

/** What is asked in the street of the fractions, each at its own place. */
export const fractionsTask = fountainTask;
export type FractionsTask = z.infer<typeof fractionsTask>;
