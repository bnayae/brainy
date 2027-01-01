import type { MarkPaint } from "../../street/marks";

/** Words over a street, as everywhere in the world: white, with a soft shade. */
export const sign: MarkPaint["sign"] = {
  back: "#0a0e1a",
  text: "#ffffff",
  font: '"Rubik Variable", system-ui, sans-serif',
};
/** What the light of a task says, in every street. It never says it alone: a word or a place goes along. */
export const hues = {
  /** What the player does now. */
  now: [1, 0.72, 0.28],
  /** Too much, or not that. */
  off: [1, 0.33, 0.24],
  /** What is added to something that one knows. */
  more: [0.2, 0.78, 0.74],
} as const satisfies Record<string, readonly [number, number, number]>;
export type Hue = readonly [red: number, green: number, blue: number];
/** Places of their own, one beside the other. */
export const places: readonly Hue[] = [
  [0.37, 0.78, 1],
  [0.62, 0.92, 0.42],
  [1, 0.56, 0.75],
  [0.78, 0.62, 1],
];
