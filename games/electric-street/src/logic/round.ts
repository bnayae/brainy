import { z } from "@brainy/game-sdk";

const line = z.string().min(1).max(90);
const stage = z.object({
  /** What the circuit that waits is good for. */
  waits: line,
  /** One more circuit works, and something more shines. */
  next: line,
  /** All that belongs to the stage shines. */
  street: line,
});
export const round = z.object({
  id: z.enum(["switch"]),
  /** What is made here, and what it is good for. It is read first. */
  title: line,
  /** Why it doesn't work yet. */
  open: line,
  /** While the current is on its way. */
  runs: line,
  /** While the hand tries on the wall what was chosen, and its light is on its way. */
  tries: line,
  /** What was made, and why it works. */
  done: line,
  because: line,
  /** After somebody opened it again, to see what happens. */
  again: line,
  /** It says where to look, and never what to press. */
  hint: line,
  /** Of every stage that stands in the street. */
  stages: z.object({
    loop: stage,
    source: stage,
    same: stage,
    volts: stage,
    ohms: stage,
    ways: stage,
    law: stage,
    power: stage,
    fuse: stage,
  }),
});
export type Round = z.infer<typeof round>;
