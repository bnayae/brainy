import type { Cell } from "./floor";
import type { Kind } from "./round";

/** What the ground points at. `whole`: all of each bed, also what is on the other side of the trees. */
export interface Point {
  cells?: Cell[];
  whole?: boolean;
  /** One metre less is counted along the width, or along the height. It is written on the length itself. */
  less?: { w?: boolean; h?: boolean };
}
/** One moment of a demonstration: something is said, and the explorer does it. */
export interface Beat<K extends Kind> {
  say: string;
  /** The calculation, in digits. */
  math?: string;
  point?: Point;
  /** Goes to a circle, and does there what it is for. */
  go?: K["spot"];
  act?: Exclude<K["spot"], "aim">;
  /** Sets this much and sends it. */
  send?: number;
}
/** One task that the explorer solves alone, for whoever meets this kind for the first time. */
export interface Demo<K extends Kind> {
  item: K["item"];
  beats: Beat<K>[];
}
/** A way to calculate, as one can choose it: what it counts on the ground, and what is told when it isn't the right one. */
export interface Reason {
  math: string;
  point: Point;
  /** Null for the right one. */
  tell: string | null;
}
/** Remembers which demonstrations were seen, on this device only. */
export interface Seen {
  has(stage: string): boolean;
  add(stage: string): void;
}

/** Seconds to read this and to look at the ground, also for whoever reads slowly. */
export const readingTime = ({ say, math }: { say: string; math?: string }) =>
  Math.max(2.4, 1 + say.split(" ").length * 0.34 + (math ? 0.8 : 0));
