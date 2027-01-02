import { z } from "@brainy/game-sdk";

const line = z.string().min(1).max(90);
export const round = z.object({
  id: z.enum(["switch"]),
  /** What is made here, and what it is good for. It is read first. */
  title: line,
  /** Why it doesn't work yet. */
  open: line,
  /** While the current is on its way. */
  runs: line,
  /** What was made, and why it works. */
  done: line,
  because: line,
  /** After somebody opened it again, to see what happens. */
  again: line,
  /** It says where to look, and never what to press. */
  hint: line,
  /** What the circuit that waits is good for. */
  waits: line,
  /** One more circuit works, and its lamp shines. */
  next: line,
  /** All of them shine. */
  street: line,
});
export type Round = z.infer<typeof round>;
