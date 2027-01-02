import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(110);
const from = {
  // On the first floor one brings air to those who dig.
  feather: ["drop"],
  enters: ["far", "both", "near"],
  turns: ["crews", "same", "short"],
  door: ["door", "blaze"],
  crews: ["3", "4", "12"],
  moved: ["turns", "stays", "stops"],
  down: ["ride"],
  // On the second one finds out where the gas hides.
  cage: ["take"],
  listen: ["one", "two"],
  half: ["3", "2", "0"],
  tired: ["seeds", "away", "sing"],
  first: ["smell", "breath", "dark"],
  wash: ["none", "pair", "third"],
} as const;
export type Id = keyof typeof from;
const ids = Object.keys(from) as [Id, ...Id[]];
export type Act = (typeof from)[Id][number];
export const acts = [...new Set(Object.values(from).flat())] as [Act, ...Act[]];

export const floors = ["air", "song"] as const;
export type Floor = (typeof floors)[number];
export const floorOf = (id: Id): Floor => (ids.indexOf(id) < ids.indexOf("cage") ? "air" : "song");

/** What the points at the sides show. Of each floor the first three are for understanding, and the others are hints. */
const ofAir = ["warm", "oxygen", "easy", "feather", "flame", "lamps"] as const;
const ofSong = ["gas", "blood", "breath", "song", "halves", "doors"] as const;
const ideas = [...ofAir, ...ofSong] as const;
export type Idea = (typeof ideas)[number];
export const sideOf = (id: Idea) => (ideas.indexOf(id) % 6 < 3 ? "left" : "right");
const point = z.object({
  id: z.enum(ideas),
  /** One word under it. */
  name: z.string().min(2).max(8),
  title: line,
  more: line,
});
export type Point = z.infer<typeof point>;

export const round = z
  .object({
    id: z.enum(ids),
    /** What all of this floor is for. */
    goal: z.string().min(4).max(32),
    title: z.string().min(2).max(34),
    more: line,
    /** Before the first step of a floor. */
    opens: z.object({ title: z.string().min(2).max(34), more: line }).optional(),
    /** From right to left. */
    choices: z.array(z.object({ act: z.enum(acts), word: z.string().min(1).max(12) })).min(1),
    /** What came out of a choice that wasn't it, and why. */
    tells: z.partialRecord(z.enum(acts), line),
    done: z.string().min(2).max(34),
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
