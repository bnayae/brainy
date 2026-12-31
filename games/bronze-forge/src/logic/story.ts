import { z } from "@brainy/game-sdk";

const line = z.string().min(2).max(170);
/** A story to read. What the Greeks told and what is so are always two different things here. */
export const story = z.object({
  id: z.enum(["hephaestus", "talos", "cyclopes", "prometheus"]),
  title: z.string().min(2).max(40),
  /** A few short lines on each page. */
  pages: z.array(z.array(line).min(1).max(3)).min(3).max(7),
  /** What is known today about something in it. */
  truth: line,
  /** Something to think about. Nobody checks it. */
  think: line,
});
export type Story = z.infer<typeof story>;
export const card = z.object({ id: z.string(), title: z.string(), text: line, did: line, near: line });
export type Card = z.infer<typeof card>;
