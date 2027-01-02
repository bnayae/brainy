import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(140);
/** In seconds of the recording. Before 0 the lips are still closed. */
const moment = z.number().min(-1).max(2);
/** Some letters of a word: from which one, and how many. */
const letters = z.tuple([z.number().int().min(0), z.number().int().min(1)]);
export type Letters = z.infer<typeof letters>;

/** A part of the word, as one looks at it slowly. */
const stage = z.object({
  from: moment,
  /** How long it lasts there, in seconds. */
  slow: z.number().min(0.3).max(4),
  /** Its first moment goes by fast, like the real one. */
  burst: z.boolean().optional(),
  on: letters,
  say: line,
  /** How much air goes out, and how much the throat hums, from 0 to 1. */
  air: z.number().min(0).max(1),
  hum: z.number().min(0).max(1).optional(),
  /** Something touches, or only comes near. */
  meets: z.enum(["touch", "near"]).optional(),
  /** Here the two words of the pair are different. */
  key: z.boolean().optional(),
});
export type Stage = z.infer<typeof stage>;

/** What else to look at where the words differ: the jaw, the lips, the throat, and two parts of the tongue. */
export const spots = ["jaw", "lips", "throat", "body", "root"] as const;
export type Spot = (typeof spots)[number];

export const word = z
  .object({
    /** As it is written in English. */
    id: z.string().regex(/^[a-z]{2,8}$/),
    means: z.string().min(1).max(20),
    /** What the mouth does where the words differ, in a few words. */
    mouth: z.string().min(2).max(60),
    /** The letters of the sound that is another one. */
    hot: letters,
    end: moment,
    /**
     * Which form the mouth has when. Between two of them it moves, and between two of the same one it stays. Which forms
     * there are is known to whoever draws the mouth, and a test checks it.
     */
    keys: z.array(z.tuple([moment, z.string()])).min(2),
    stages: z.array(stage).min(2),
    spots: z.array(z.enum(spots)).default([]),
  })
  .refine(
    (w) => w.keys.every((k, i) => !i || k[0] > (w.keys[i - 1]?.[0] ?? 0)),
    "the forms come one after another",
  )
  .refine((w) => w.stages.every((s, i) => !i || s.from > (w.stages[i - 1]?.from ?? 0)), "and the parts too")
  .refine((w) => w.stages.filter((s) => s.key).length === 1, "the words differ in one part")
  .refine((w) => w.stages.every((s) => s.on[0] + s.on[1] <= w.id.length), "the letters are of the word");
export type Word = z.infer<typeof word>;

/** Two words that only one sound tells apart. `want` is what she means to say, and `got` what the other mouth makes of it. */
export const pair = z
  .object({
    id: z.string().regex(/^[a-z]+-[a-z]+$/),
    want: word,
    got: word,
    /** What is told when the other word comes alive. Without it, only what it means. */
    wakes: line.optional(),
    what: line,
    /** The tongue stands in another place, so a line of the other tongue shows something. */
    apart: z.boolean().default(true),
  })
  .refine((p) => p.id === `${p.want.id}-${p.got.id}`, "it is named after its words");
export type Pair = z.infer<typeof pair>;
export type Which = "want" | "got";
