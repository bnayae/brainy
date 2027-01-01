import { z } from "@brainy/game-sdk";
import { buildOf } from "./code";

const letter = z.enum(["A", "T", "G", "C"]);
const three = z.string().regex(/^[ATGC]{3}$/);
/**
 * A few letters of a protein that gives light, as they are known: every three letters are one link of it. Then there are
 * letters that one can change, and the light of each row of links. The first letters of `links` are those of nature.
 */
export const glowTask = z
  .object({
    id: z.literal("jelly"),
    /** How many links the whole protein has. */
    whole: z.number().int().positive(),
    links: z.array(z.object({ letters: three, others: z.array(three).length(2) })).length(3),
    /** Which of the nine letters one can change, and into what. */
    changes: z.array(
      z.object({ at: z.number().int().min(0).max(8), letters: z.array(letter).min(2).max(4) }),
    ),
    /** What light comes of the link in the middle. */
    lights: z.record(z.string(), z.enum(["green", "blue"])),
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine(
    (t) => t.links.every(({ letters, others }) => others.every((o) => buildOf(o) !== buildOf(letters))),
    "the others build another link",
  )
  .refine(
    (t) =>
      t.changes.every(({ at, letters }) =>
        letters.includes(t.links.flatMap((l) => [...l.letters])[at] as "A"),
      ),
    "what is there at first is one of the letters",
  );
export type GlowTask = z.infer<typeof glowTask>;
