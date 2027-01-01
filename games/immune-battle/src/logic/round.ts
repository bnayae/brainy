import { z } from "@brainy/game-sdk";
import { places } from "./battle";

const line = z.string().min(2).max(140);
/** Where one can stand and do something: before the three places of the bacteria, and beside the vessel. */
export const spots = [...places, "vessel"] as const;
export type SpotId = (typeof spots)[number];

const germs = z.partialRecord(z.enum(places), z.number().int().min(0).max(16));
const splits = z.partialRecord(z.enum(places), z.number().min(4).max(60));
const wave = z.object({ germs, splits: splits.default({}) });

/** What may come out of it, by the round. Every one of them is told in the words of the content. */
const comes = {
  guard: ["sent", "empty", "busy"],
  call: ["sent", "empty", "busy", "called"],
  hunt: ["sent", "empty", "busy", "spent", "lost"],
} as const;
export type Comes = (typeof comes)[keyof typeof comes][number];

const battle = z
  .object({
    id: z.enum(["guard", "call", "hunt"]),
    title: line,
    more: line.optional(),
    /** One after the other: the next comes when the one before is gone. */
    waves: z.array(wave).min(1),
    /** The words under the circles. */
    words: z.object({ send: line, call: line.optional() }),
    tells: z.record(z.string(), line),
    done: line,
    end: line,
    hint: line,
  })
  .refine((r) => comes[r.id].every((c) => r.tells[c]), "everything that may come out is told");
const question = z
  .object({
    id: z.string().regex(/^ask-[a-z-]+$/),
    title: line,
    more: line.optional(),
    /** What is seen meanwhile. */
    wave: wave.optional(),
    choices: z
      .array(
        z.object({ at: z.enum(places), word: line, sign: z.string().min(2), right: z.boolean(), tell: line }),
      )
      .min(2)
      .max(3),
    done: line,
    end: line,
    hint: line,
  })
  .refine((r) => r.choices.filter((c) => c.right).length === 1, "one of them is right")
  .refine(
    (r) => new Set(r.choices.map((c) => c.at)).size === r.choices.length,
    "each has a place of its own",
  );

export type Fight = z.infer<typeof battle>;
export type Question = z.infer<typeof question>;
export const round = z.union([battle, question]);
export type Round = z.infer<typeof round>;
export const asks = (r: Round): r is Question => "choices" in r;
