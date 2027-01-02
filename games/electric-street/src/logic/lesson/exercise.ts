import type { Board } from "./board";
import type { Dice } from "./dice";

/** The steps of the ladder, in the order in which one stands on the other. */
export const STAGES = ["loop", "source", "same", "volts", "ohms", "ways", "law", "power", "fuse"] as const;
export type StageId = (typeof STAGES)[number];

export interface Choice {
  id: string;
  name: string;
  /** What one sees after choosing it: true for this very circuit, and never only "wrong". */
  tells: string;
  /** The circuit as it is after it, where choosing it changes something. */
  board?: Board;
}
/** One exercise. It is made while playing, and the answer is what the solver found and not what somebody wrote. */
export interface Exercise {
  /** Stage, kind, level and seed: enough to make the very same one again. */
  id: string;
  stage: StageId;
  kind: string;
  level: number;
  boards: readonly Board[];
  /** How it is laid on the wall: on which side the cells are, and whether it is mirrored. It changes nothing but the look. */
  laid: { side: number; mirror: boolean };
  /** The circuit as it is at last, where it isn't one of those: one more lamp beside the others. */
  after?: Board;
  ask: string;
  choices: readonly Choice[];
  /** The id of the one choice that is right. */
  answer: string;
  /** Why it came out that way, with the parts and the numbers of this circuit. */
  because: string;
  /** How one finds it out, a step at a time. Shown only on another circuit, as help. */
  how: readonly string[];
}
export type Made = Omit<Exercise, "id" | "stage" | "kind" | "level" | "laid">;
/** Makes one, or nothing when chance brought a circuit that has no single answer. Then it is thrown again. */
export type Maker = (d: Dice, level: number) => Made | null;
export interface KindOf {
  stage: StageId;
  /** From which level on it comes. */
  from: number;
  /** With this one the stage begins. */
  first?: boolean;
  make: Maker;
}
/** The levels of each stage, from 0. */
export const TOP = 2;

/** So many wrong numbers as are needed beside the right one, each of them once. */
export function near(d: Dice, right: number, others: readonly number[], count = 3): number[] {
  const wrong = d.mix([...new Set(others)].filter((n) => n !== right)).slice(0, count);
  return d.mix([right, ...wrong]);
}
