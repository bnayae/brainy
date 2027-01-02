/**
 * How it goes at one thing that is asked: numbers that only grow while one is at it. A game gives them to the door to
 * help, as it knows them anyway, and doesn't know what becomes of them (docs in the spec of the play count).
 */
export interface SoFar {
  /** What was answered wrongly until now, and what was answered rightly. */
  wrong: number;
  right: number;
  /** A round is over now, and another one wasn't begun. */
  over?: boolean;
  /** The stage one is at, by its name in the game. Never what somebody typed or said. */
  at?: string;
}
/** What just happened, in one word. */
export type Went = "wrong" | "right" | "over" | "hint" | "steps";
