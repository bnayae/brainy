import { Draw } from "./draw";
import { Kick } from "./kick";
import type { Hands, Power } from "./power";
import { Pulse } from "./pulse";
import { Robot } from "./robot";
import { Surf } from "./surf";

/** The moves that a character can have. The list of characters names one of these. */
export const powers = {
  draw: Draw,
  kick: Kick,
  pulse: Pulse,
  robot: Robot,
  surf: Surf,
} satisfies Record<string, new (hands: Hands) => Power>;
export type { Answer, Going, Hands, Power, Target, View } from "./power";
