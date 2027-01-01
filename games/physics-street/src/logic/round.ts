import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(110);
/** What one can choose in the circles: where to stand, what lands first, how far it falls, and how fast one throws. */
export const acts = [
  "under",
  "iron",
  "together",
  "apple",
  "two",
  "one",
  "5",
  "6",
  "7",
  "coin",
  "both",
  "sinks",
  "floats",
  "8",
  "12",
] as const;
export type Act = (typeof acts)[number];
const from = {
  story: ["under"],
  first: ["iron", "together", "apple"],
  /** The same once more with something else, for whoever didn't expect it. */
  twins: ["two", "together", "one"],
  next: ["7", "6", "5"],
  /** In the water: which of two floats, and where ice belongs. */
  float: ["coin", "both", "apple"],
  same: ["sinks", "floats"],
  around: ["12", "8", "5"],
} as const;
export type Id = keyof typeof from;

/** What the points at the sides show. Those on the left are for understanding, and those on the right are hints. */
export const ideas = ["push", "air", "fall", "size", "weight", "shape"] as const;
export type Idea = (typeof ideas)[number];
const point = z.object({
  id: z.enum(ideas),
  /** One word under it. */
  name: z.string().min(2).max(7),
  title: line,
  more: line,
});
export type Point = z.infer<typeof point>;

export const round = z
  .object({
    id: z.enum(["story", "first", "twins", "next", "float", "same", "around"]),
    title: line,
    more: line,
    /** Before the first step: what the whole street asks. */
    opens: z.object({ title: line, more: line }).optional(),
    /** From right to left. */
    choices: z.array(z.object({ act: z.enum(acts), word: z.string().min(1).max(14) })).min(1),
    /** What came out of a choice that wasn't it, and why. */
    tells: z.partialRecord(z.enum(acts), line),
    done: line,
    why: line,
    /** A small push, which doesn't give the answer. */
    hint: line.optional(),
    /** In the order in which they help. */
    points: z.array(point).max(6).optional(),
  })
  .refine(
    (r) => r.choices.map((c) => c.act).join() === from[r.id].join(),
    "the choices are those of its round",
  );
export type Round = z.infer<typeof round>;
