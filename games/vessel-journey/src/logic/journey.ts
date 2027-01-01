import { z } from "@brainy/game-sdk";

const side = z.enum(["right", "left"]);
export type Side = z.infer<typeof side>;
/** One way to the place: to which side it goes at each of the two forks. */
export const journey = z.object({
  id: z.string().min(2).max(40),
  turns: z.tuple([side, side]),
});
export type Journey = z.infer<typeof journey>;

/** The vessels of the way, from the widest one. Two of them lead away from the place. */
export type Part = "trunk" | "near" | "nearNot" | "small" | "smallNot" | "venule";
/** Where one may begin again. */
export const starts = ["trunk", "near", "venule"] as const;
export type Start = (typeof starts)[number];

/** What one reads and does now. There is always exactly one. */
export const moments = [
  "swim",
  "first",
  "nearer",
  "second",
  "lost",
  "narrow",
  "place",
  "beside",
  "missed",
  "hold",
  "through",
  "out",
] as const;
export type Moment = (typeof moments)[number];
