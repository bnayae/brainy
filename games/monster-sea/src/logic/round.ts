import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(140);
/** Something at the side that explains one thing. While it is open the sea waits. */
const point = z.object({ id: z.string(), name: z.string().min(2).max(14), say: line });
const told = {
  title: line,
  more: line,
  done: line,
  points: z.array(point).min(1).max(3),
  /** What a hint says, by what went wrong. None of them says what to press. */
  hints: z.record(z.string(), line),
};
/** How many heads she has. */
export const HEADS = 6;
const head = z
  .number()
  .int()
  .min(0)
  .max(HEADS - 1);

/** Her heads come down one after the other, in an order that comes again and again. */
const feed = z
  .object({
    id: z.string(),
    kind: z.literal("feed"),
    ...told,
    /** The order, from its beginning to where it begins again. */
    order: z.array(head).min(3).max(8),
    /** For how long each of them is down, and how long a fish flies, in seconds. */
    beat: z.number().min(1).max(4),
    flight: z.number().min(0.5).max(2),
    tells: z.object({ late: line, other: line, carried: line }),
  })
  // Whoever throws when a head comes down is late, and whoever knows the next one has all of its time.
  .refine(
    (r) => r.flight < r.beat && r.beat - r.flight < 0.4,
    "a fish flies nearly as long as a head is down",
  )
  .refine((r) => new Set(r.order).size > 2, "an order of two is no riddle")
  .refine(
    (r) => r.order.every((h, i) => h !== r.order[(i + 1) % r.order.length]),
    "no head comes down twice in a row",
  );
export type Feed = z.infer<typeof feed>;

export const breaths = ["swallows", "rests", "blows"] as const;
const beat = z.object({ does: z.enum(breaths), long: z.number().min(0.5).max(12) });
export type Beat = z.infer<typeof beat>;

export const wholeOf = (beats: readonly Beat[]) => beats.reduce((sum, b) => sum + b.long, 0);
/** How long each time is in which she doesn't swallow. */
function gapsOf(beats: readonly Beat[]): number[] {
  const out: number[] = [0];
  for (const b of beats)
    if (b.does === "swallows") out.push(0);
    else out[out.length - 1] = (out.at(-1) ?? 0) + b.long;
  return out;
}
/** The whirlpool does the same things again and again, and the way past it takes some time. */
const cross = z
  .object({
    id: z.string(),
    kind: z.literal("cross"),
    ...told,
    beats: z.array(beat).min(2).max(6),
    /** How long the way takes, in seconds. */
    crossing: z.number().min(1).max(10),
    /** Between which two berths it goes. */
    from: z.number().int().min(1).max(3),
    /** What one reads once there is a clock. */
    plan: line,
    tells: z.object({ caught: line, waits: line, goes: line }),
  })
  .refine((r) => r.beats[0]?.does === "swallows", "the clock begins where she begins to swallow")
  .refine((r) => {
    const gaps = gapsOf(r.beats);
    return Math.max(...gaps) > r.crossing + 0.5;
  }, "there is enough time to pass, and a little more")
  .refine(
    (r) => gapsOf(r.beats).reduce((a, b) => a + b, 0) < wholeOf(r.beats) - 1,
    "and not at every moment",
  );
export type Cross = z.infer<typeof cross>;

export const round = z.union([feed, cross]);
export type Round = z.infer<typeof round>;
