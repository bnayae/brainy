import { z } from "@brainy/game-sdk";

/** The four halves that a step of the ladder is made of: how long each is, and how many teeth it has. */
export const HALVES = {
  A: { fits: "T", long: true, teeth: 2 },
  T: { fits: "A", long: false, teeth: 2 },
  G: { fits: "C", long: true, teeth: 3 },
  C: { fits: "G", long: false, teeth: 3 },
} as const;
export type Half = keyof typeof HALVES;
export const KINDS = ["A", "T", "G", "C"] as const;
export const fitOf = (half: Half): Half => HALVES[half].fits;
/** One side of the ladder from top to bottom, and the side that fits it. */
export const sideOf = (strand: string): Half[] => [...strand] as Half[];
export const otherSide = (strand: string): Half[] => sideOf(strand).map(fitOf);

const strand = z.string().regex(/^[ATGC]{4,5}$/);
/**
 * `fill`: the lowest steps miss their second half, so many of them. `changed`: one step isn't what it was, and it is
 * looked for.
 */
export const helixTask = z.discriminatedUnion("ask", [
  z
    .object({
      id: z.string().min(1),
      level: z.number().int().min(0).max(4),
      ask: z.literal("fill"),
      strand,
      open: z.number().int().min(2).max(5),
    })
    .refine((t) => t.open <= t.strand.length, "no more are missing than there are"),
  z
    .object({
      id: z.string().min(1),
      level: z.number().int().min(0).max(4),
      ask: z.literal("changed"),
      strand: strand.length(4),
      now: strand.length(4),
    })
    .refine(
      (t) => [...t.strand].filter((half, i) => half !== t.now[i]).length === 1,
      "exactly one step is another one",
    ),
]);
export type HelixTask = z.infer<typeof helixTask>;
