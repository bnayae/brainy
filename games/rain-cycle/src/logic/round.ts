import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(140);
/** What one can do in the three circles. */
export const acts = ["heat", "lift", "wind", "cold", "river", "ground", "plant"] as const;
export type Act = (typeof acts)[number];

/** What may come out of it, by the round. Every one of them is told in the words of the content. */
const comes = {
  bring: ["rises", "warm", "thin", "cloud", "up", "grass", "carried", "rain"],
  missing: ["more", "sea", "carried", "rain"],
  where: ["river", "ground", "plant", "all"],
} as const;
/** And what one chooses from. */
const from = {
  bring: ["heat", "lift", "wind"],
  missing: ["heat", "cold", "wind"],
  where: ["river", "ground", "plant"],
} as const;
/** And what is there already, for whoever comes back to the middle of it. */
const has = { bring: ["vapour", "ready"], missing: [], where: [] } as const;
export type Id = keyof typeof comes;
export type Comes = (typeof comes)[Id][number];

export const round = z
  .object({
    id: z.enum(["bring", "missing", "where"]),
    title: line,
    more: line.optional(),
    /** From the sea to the mountain. */
    choices: z.array(z.object({ act: z.enum(acts), word: line })).length(3),
    tells: z.record(z.string(), line),
    /** What is said once it is solved. */
    done: line,
    /** A small push towards something, by what is still missing. */
    hints: z.partialRecord(z.enum(acts), line),
  })
  .refine(
    (r) => [...comes[r.id], ...has[r.id]].every((c) => r.tells[c]),
    "everything that may come out is told",
  )
  .refine(
    (r) => from[r.id].every((a) => r.choices.some((c) => c.act === a)),
    "the choices are those of its round",
  );
export type Round = z.infer<typeof round>;
