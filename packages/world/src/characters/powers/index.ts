import type { Hands, Power } from "./power";

/**
 * The moves that a character can have. The list of characters names one of these. Each one is a file of its own that is
 * loaded only with whoever has it, so another move costs nothing to those who don't use it.
 */
export const powers = {
  draw: () => import("../own/draw").then((m) => m.Draw),
  kick: () => import("../own/kick").then((m) => m.Kick),
  pulse: () => import("../own/pulse").then((m) => m.Pulse),
  robot: () => import("../own/robot").then((m) => m.Robot),
  surf: () => import("../own/surf").then((m) => m.Surf),
} satisfies Record<string, () => Promise<new (hands: Hands) => Power>>;
export type { Answer, Going, Hands, Power, Target, View } from "./power";
