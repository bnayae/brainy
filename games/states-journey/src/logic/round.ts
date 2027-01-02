import { z } from "@brainy/game-sdk";
import { ices } from "./lake";

const line = z.string().min(2).max(110);
const few = z.number().int().min(0).max(40);
const many = z.number().int().min(1).max(400);

export const stations = ["lake", "wall", "pool", "ship"] as const;
export type Station = (typeof stations)[number];

/** What is asked. Its answer is never written in the content: it comes out of the physics (`answer.ts`). */
const asks = z.discriminatedUnion("what", [
  /** Three ways over the lake, each with its own ice. */
  z.object({
    what: z.literal("way"),
    ways: z.array(z.object({ act: z.string(), ice: z.enum(ices), marks: few })).min(2),
  }),
  /** How many blocks have to freeze, so that the lantern is full. */
  z.object({ what: z.literal("fill"), has: few }),
  /** What one will see at the wall after so much heat. */
  z.object({ what: z.literal("sees"), blocks: few, holds: few, top: few, heat: few }),
  /** How much heat brings the wall down, when some has to stay in the lantern. */
  z.object({ what: z.literal("heat"), blocks: few, holds: few, top: few, has: few, keep: few }),
  /** How to go over the pool: how long each foot rests. */
  z.object({
    what: z.literal("gait"),
    gaits: z.array(z.object({ act: z.string(), rests: z.number().int().min(50).max(5000) })).min(2),
  }),
  z.object({ what: z.literal("pull") }),
  /** How many litres lift it. */
  z.object({ what: z.literal("litres"), load: many, step: many, most: many }),
  z.object({ what: z.literal("cloud") }),
  /** Why it is so. Here alone the content says which one is true, and every one of them is answered. */
  z.object({ what: z.literal("why"), because: z.string() }),
]);
export type Asks = z.infer<typeof asks>;
/** What is answered with a number, on the same ring that gives and takes heat everywhere. */
export const numbers = ["fill", "heat", "litres"] as const;
export const counts = (a: Asks) => (numbers as readonly string[]).includes(a.what);

/** A point at the side. The left ones explain, the right ones give a clue, and none of them says the answer. */
const point = z.object({
  id: z.string(),
  side: z.enum(["left", "right"]),
  /** It is written under a button of 48, so it is short. */
  title: z.string().max(9),
  text: line,
});
export type Point = z.infer<typeof point>;

export const round = z
  .object({
    id: z.string(),
    at: z.enum(stations),
    title: line,
    /** One short line under the question, if there is more to know. Otherwise what it is all for stands there. */
    more: line.optional(),
    asks,
    /** From right to left. None where a number is asked. */
    choices: z.array(z.object({ act: z.string(), word: z.string().min(1).max(24) })).max(3),
    /** What came out of a choice that wasn't it. For a number: `low`, and `high`. */
    tells: z.record(z.string(), line),
    done: line,
    why: line,
    /** Where the numbers decide which one is right: what is told when it is another one. Each is whole by itself. */
    scripts: z
      .record(z.string(), z.object({ tells: z.record(z.string(), line), done: line, why: line }))
      .optional(),
    /** With the first round of a station: what one is making here, and what one finds out by it. Before any step. */
    aim: z.object({ make: line, learn: line }).optional(),
    /** With the last one: what came of it, by its name. */
    made: line.optional(),
    points: z.array(point).max(6),
  })
  .refine((r) => counts(r.asks) === !r.choices.length, "a number is turned, and everything else is chosen")
  .refine(
    (r) => ["left", "right"].every((s) => r.points.filter((p) => p.side === s).length <= 3),
    "three points at a side are the most",
  );
export type Round = z.infer<typeof round>;
