import type { DoorsTask } from "./doors-item";

/**
 * What one may find out at the sides before one goes through a door: what the name hides, where a side begins, or what makes
 * no difference. None of them says which door it is. Together they are the way to find it (docs/game-patterns.md).
 */
export type Clue =
  | "name"
  | "side"
  | "looks"
  | "corner"
  | "closed"
  | "straight"
  | "many"
  | "triangle"
  | "cut"
  | "turn"
  | "angle";
const CLUES: Readonly<Record<DoorsTask["ask"], readonly Clue[]>> = {
  name: ["name", "side", "looks"],
  sides: ["side", "corner"],
  not: ["closed", "straight", "many"],
  angles: ["triangle", "cut"],
  floor: ["turn", "angle"],
};
export const cluesOf = ({ ask }: DoorsTask) => CLUES[ask];
