import { z } from "@brainy/game-sdk";

const word = z.object({
  word: z.string().min(1),
  /** What it is, in the language of whoever plays. */
  means: z.string().min(1),
  /** Before the sound that decides, that sound, and after it. */
  parts: z.tuple([z.string(), z.string().min(1), z.string()]),
});
/** Two words that differ in one sound only. */
export const pair = z
  .object({
    id: z.string().min(1),
    words: z.tuple([word, word]),
    /** Both are things that one can see. Without it the pair goes by the letters of its sounds. */
    things: z.boolean().default(true),
    /** What the mouth does differently, in one short line. */
    differs: z.string().min(1),
    /** Two hints that teach how to hear it: where to listen and for what, and what one's own mouth tells. */
    hints: z.tuple([z.string().min(1), z.string().min(1)]),
  })
  .refine(({ words }) => words.every((w) => w.parts.join("") === w.word), "The parts aren't the word")
  .refine(({ id, words: [a, b] }) => id === `${a.word}-${b.word}`, "The id is the two words");
export type Pair = z.infer<typeof pair>;
export type Word = Pair["words"][number];
