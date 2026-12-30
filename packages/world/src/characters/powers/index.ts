import { Draw } from "./draw";
import type { Hands, Power } from "./power";

/** The moves that a character can have. The list of characters names one of these. */
export const powers = {
  draw: Draw,
} satisfies Record<string, new (hands: Hands) => Power>;
export type { Going, Hands, Power, Target, View } from "./power";
