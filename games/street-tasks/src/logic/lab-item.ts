import { z } from "@brainy/game-sdk";

const letter = z.enum(["A", "T", "G", "C"]);
/**
 * A place in the DNA where people have different letters, as it is known: its name in the research, the chromosome it is
 * in, the two letters, and which of them goes with more melanin.
 */
const place = z
  .object({
    snp: z.string().regex(/^rs\d+$/),
    chromosome: z.number().int().min(1).max(22),
    letters: z.tuple([letter, letter]),
    more: letter,
  })
  .refine((p) => p.letters[0] !== p.letters[1], "two different letters")
  .refine((p) => p.letters.includes(p.more), "the one with more is one of the two");
/** What one can look at in the laboratory. Nothing there is right or wrong, so there is no answer and no level. */
export const labTask = z
  .object({
    id: z.enum(["eyes", "skin", "hair"]),
    places: z.array(place).min(1).max(4),
    /** Where this is written. */
    sources: z.array(z.string().min(1)).min(1),
  })
  .refine((t) => new Set(t.places.map((p) => p.snp)).size === t.places.length, "each place once");
export type LabTask = z.infer<typeof labTask>;
export type LabPlace = LabTask["places"][number];
