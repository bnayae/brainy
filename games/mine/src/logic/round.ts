import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(110);
const ids = ["feather", "enters", "turns", "door", "crews", "moved", "down", "cage", "listen", "half", "tired", "first", "wash"] as const; // biome-ignore format: in a line
export type Id = (typeof ids)[number];

export const floors = ["air", "song"] as const;
export type Floor = (typeof floors)[number];
/** On the first floor one brings air to those who dig, and on the second one finds out where the gas hides. */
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
const said = {
  id: z.enum(ids),
  /** What all of this floor is for. */
  goal: z.string().min(4).max(32),
  title: z.string().min(2).max(34),
  more: line,
  /** Before the first step of a floor. */
  opens: z.object({ title: z.string().min(2).max(34), more: line }).optional(),
  done: z.string().min(2).max(34),
  why: line,
  /** A small push, which doesn't give the answer. */
  hint: line.optional(),
  /** In the order in which they help. */
  points: z.array(point).max(6).optional(),
};
/** Something to choose, and what came out of it if it isn't it, and why. */
const choice = z.object({ act: z.string().min(1), word: z.string().min(1).max(12), tells: line.optional() });
export type Choice = z.infer<typeof choice>;

/**
 * The words of a round. What changes from one mine to the other is in {braces}, and `words.ts` puts it in. Where the
 * choices are numbers or doors they are worked out there, and `tells` says what comes out of each kind of mistake.
 */
export const script = z.object({
  ...said,
  choices: z.array(z.object({ act: z.string(), word: z.string().min(1).max(12) })),
  tells: z.record(z.string(), line),
});
export type Script = z.infer<typeof script>;

/** A round as one plays it. Its choices stand from right to left. */
export const round = z
  .object({ ...said, choices: z.array(choice).min(1).max(3) })
  .refine((r) => new Set(r.choices.map((c) => c.act)).size === r.choices.length, "every choice is there once")
  .refine((r) => !/[{}]|undefined|NaN/.test(JSON.stringify(Object.values(r).flatMap((v) => (typeof v === "string" ? [v] : [])))), "nothing is left open"); // biome-ignore format: in a line
export type Round = z.infer<typeof round>;
export type Act = string;
