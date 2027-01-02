import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(140);
/** What one can do in the three circles. */
export const acts = ["heat", "lift", "wind", "cold", "river", "ground", "plant"] as const;
export type Act = (typeof acts)[number];

/** The three that come one after the other. Each has several scripts, apart from the first, and one of them comes by chance. */
export const kinds = ["bring", "missing", "where"] as const;
export type Kind = (typeof kinds)[number];
/** What may come out of it. */
export type Comes =
  | "rises"
  | "warm"
  | "thin"
  | "cloud"
  | "up"
  | "grass"
  | "carried"
  | "rain"
  | "more"
  | "sea"
  | "river"
  | "ground"
  | "plant"
  | "all";
/** What one chooses from. */
const from = {
  bring: ["heat", "lift", "wind"],
  missing: ["heat", "cold", "wind"],
  where: ["river", "ground", "plant"],
} as const;
/** What is told of a script, by what it lacks. Every one of them is in the words of the content, and nothing else is. */
const comes: Record<Kind, Partial<Record<Act | "all", readonly (Comes | "vapour" | "ready")[]>>> = {
  // What is there already is told too, for whoever comes back to the middle of it.
  bring: {
    all: ["rises", "warm", "thin", "cloud", "up", "grass", "carried", "rain", "vapour", "ready"],
  },
  missing: {
    wind: ["more", "sea", "carried", "rain"],
    heat: ["thin", "grass", "rises", "rain"],
    cold: ["warm", "grass", "cloud", "rain"],
  },
  where: {
    all: ["river", "ground", "plant", "all"],
    river: ["river", "ground", "plant", "all"],
    ground: ["river", "ground", "plant", "all"],
    plant: ["river", "ground", "plant", "all"],
  },
};

export const round = z
  .object({
    id: z.string(),
    kind: z.enum(kinds),
    /** The one thing that it is about. Without it all of them are to be found, or done one after the other. */
    needs: z.enum(acts).optional(),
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
  .refine((r) => {
    const all = comes[r.kind][r.needs ?? "all"];
    return !!all && all.length === Object.keys(r.tells).length && all.every((c) => r.tells[c]);
  }, "everything that may come out is told, and nothing else")
  .refine(
    (r) => from[r.kind].every((a) => r.choices.some((c) => c.act === a)),
    "the choices are those of its round",
  )
  .refine(
    (r) => (r.needs ? [r.needs] : from[r.kind]).every((a) => r.hints[a]),
    "there is a hint towards everything that one may miss",
  );
export type Round = z.infer<typeof round>;
