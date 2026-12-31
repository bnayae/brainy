import { z } from "@brainy/game-sdk";
import { turnsFor } from "../floor";
import { MOST_TURNS } from "../item";
import { type Form, high, area as one, top, wide } from "./form";
import { fox, type Part } from "./fox";

/** What is asked, one after another. Each leans on what came before it. */
export const stages = ["body", "tail", "hip", "head", "tip", "leg"] as const;
export type Stage = (typeof stages)[number];
/** What may be asked about in a stage. The second one is for the next fox. */
export const asked = {
  body: { body: ["body"] },
  tail: { tail: ["tail"] },
  hip: { hip: ["hip"], chest: ["chest"] },
  head: { head: ["head"] },
  tip: { tip: ["tip"], snout: ["snout"] },
  leg: { leg: ["leg1", "paw1"] },
} as const satisfies Record<Stage, Record<string, readonly Part[]>>;
export type About = "body" | "tail" | "hip" | "chest" | "head" | "tip" | "snout" | "leg";
/** All that gets its light in a stage: what was asked, and what has the same sides and height. */
export const lights: Record<Stage, readonly Part[]> = {
  body: ["body"],
  tail: ["tail"],
  hip: ["hip", "chest"],
  head: ["head"],
  tip: ["tip", "snout", "ear1", "ear2"],
  leg: ["leg1", "paw1", "leg2", "paw2", "leg3", "paw3", "leg4", "paw4"],
};
export const partsOf = ({ use, about }: { use: Stage; about: string }): readonly Part[] =>
  (asked[use] as Record<string, readonly Part[]>)[about] ?? [];
export const formsOf = (t: { use: Stage; about: string }): Form[] => partsOf(t).map((p) => fox[p]);
export const area = (t: { use: Stage; about: string }) => formsOf(t).reduce((sum, f) => sum + one(f), 0);

const long = z.number().int().min(2).max(12);
/** One question about the fox. Its sides are written here too, so that whoever reads the content sees what is asked. */
export const item = z
  .object({ use: z.enum(stages), about: z.string(), w: long, h: long, top: long.optional() })
  .strict()
  .refine((t) => partsOf(t).length > 0, "this stage doesn't ask about it")
  .refine((t) => {
    const [f] = formsOf(t);
    return !!f && t.w === wide(f) && t.h === high(f) && (t.top ?? 0) === (top(f) === wide(f) ? 0 : top(f));
  }, "the sides are those of the fox")
  .refine((t) => Number.isInteger(area(t)), "the area is a whole number")
  .refine((t) => turnsFor(area(t)) <= MOST_TURNS, "too many turns of the watch for one part")
  .refine(
    (t) => ![t.w, t.h, t.w + t.h, t.w + t.h + (t.top ?? 0), 2 * (t.w + t.h)].includes(area(t)),
    "the area can't be the same number as a side, or as sides that are added",
  );
export type FoxItem = z.infer<typeof item> & { about: string };
