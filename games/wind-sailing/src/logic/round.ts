import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(140);
const name = z.string().min(2).max(16);
/** One guesses, then sees it in the boat. Each answer says what it makes one think of, and one may choose again. */
const ask = z
  .object({
    asks: line,
    choices: z
      .array(z.object({ id: z.string(), name, says: line }))
      .min(2)
      .max(3),
    right: z.string(),
    /** What it is seen in: the boat, or a balloon that lets out its air to the right. */
    in: z.enum(["boat", "balloon"]).default("boat"),
  })
  .refine((a) => a.choices.some((c) => c.id === a.right), "one of the answers is right");
export type Ask = z.infer<typeof ask>;
/** Something at the side that explains one thing, or asks about it. While it is open the boat waits. */
const point = z
  .object({
    id: z.enum(["wind", "sail", "pushes", "keel", "hands", "never"]),
    name,
    say: line.optional(),
    asks: z.array(ask).max(3).default([]),
  })
  .refine((p) => !!p.say !== !!p.asks.length, "a point tells, or asks");
const spot = z.object({ x: z.number(), z: z.number() });
/** What one may guess before one sails: how far both sails are let out, or which way the boat looks. */
const choice = z.union([
  z.object({ id: z.string(), name, rope: z.number().min(0).max(1) }),
  z.object({ id: z.string(), name, turn: z.number().min(-180).max(180) }),
]);
export type Choice = z.infer<typeof choice>;
export const ranks = ["apprentice", "argonaut", "tamer", "legend"] as const;
export type Rank = (typeof ranks)[number];

export const round = z
  .object({
    id: z.string(),
    title: line,
    more: line,
    done: line,
    /** From where the wind blows, in degrees: 0 is from ahead, 90 from the left, 180 from behind. */
    wind: z.number().min(-180).max(180),
    /** In a storm it turns: so many seconds after one has left it blows from there, and after the last one it begins again. */
    shifts: z.array(z.object({ at: z.number().positive(), wind: z.number() })).default([]),
    start: spot.extend({ turn: z.number() }),
    goal: spot,
    /** Between which two sides one has to stay. Beyond them the sea takes the boat back. */
    banks: z.tuple([z.number(), z.number()]),
    guess: z.object({ asks: line, choices: z.array(choice).min(2).max(3) }),
    /** One first marks on the water where one will turn. */
    plans: z.boolean().default(false),
    /** What is drawn on the water to help: where nobody can sail, and where to turn. */
    signs: z.boolean().default(true),
    /** All the time the water shows where no sail fills, and not only to whoever stands there. */
    red: z.boolean().default(false),
    tells: z.object({ stuck: line, carried: line, plan: line.optional() }),
    points: z.array(point).min(1).max(4),
    /** What a hint says, by what went wrong. None of them says what to press. */
    hints: z.record(z.string(), line),
    /** Whoever has sailed it, and all before it, with their own hands can do something that matters. */
    rank: z.enum(ranks).optional(),
  })
  .refine(
    (r) => !!r.hints.start && !!r.hints.stuck,
    "there is a hint for the beginning, and for whoever stands",
  )
  .refine((r) => !r.plans || !!r.tells.plan, "whoever plans is told how")
  .refine((r) => r.goal.x > r.banks[0] && r.goal.x < r.banks[1], "one gets there without leaving the sea")
  .refine(
    (r) => r.guess.choices.every((c) => "rope" in c === "rope" in (r.guess.choices[0] as Choice)),
    "one guesses about one thing",
  );
export type Round = z.infer<typeof round>;

/** From where the wind blows so many seconds after one has left. */
export function windAt(r: Pick<Round, "wind" | "shifts">, t: number): number {
  const last = r.shifts.at(-1);
  if (!last) return r.wind;
  // It turns slowly, so that one can feel it, and the last one leads to the beginning again.
  const all = [{ at: 0, wind: r.wind }, ...r.shifts];
  const whole = last.at + SLOW * 2;
  const at = t % whole;
  let wind = t >= whole ? last.wind : r.wind;
  for (const [i, s] of all.entries()) {
    if (at < s.at) break;
    const was = i ? (all[i - 1]?.wind ?? r.wind) : t >= whole ? last.wind : r.wind;
    wind = was + (s.wind - was) * Math.min(1, (at - s.at) / SLOW);
  }
  return wind;
}
/** How long the wind takes to turn, in seconds. */
export const SLOW = 4;
