import type { Order } from "./order";

/**
 * Where the metals come from, asked between two orders. where: the sea, the forest or the ground. stone: the green one from
 * close by. open: the way down to the mine is open. ore: stones were brought. melts: they are in the fire. tin: whether tin
 * comes out of the same mine.
 */
export interface Origin {
  at: "where" | "stone" | "open" | "ore" | "melts" | "tin";
  /** What one chooses from, in another order each time. */
  of: readonly Place[];
  wrong: readonly number[];
  right: boolean;
  /** What was chosen last. */
  last?: number;
  /** What one looks at from close by. */
  look: Clue | null;
}
export type Place = "sea" | "forest" | "ground" | "here" | "afar";
/** What lies there to look at, and the explanation beside the stone. */
export type Clue = "stone" | "jug" | "tinstone" | "mine" | "why";
/** 1: copper comes out of the ground, and the mine is open. 2: what was brought became a bar. 3: and tin came from afar. */
export type Found = 0 | 1 | 2 | 3;

const ASKS: Partial<Record<Origin["at"], { of: readonly Place[]; clues: readonly Clue[] }>> = {
  where: { of: ["sea", "forest", "ground"], clues: ["stone", "jug"] },
  stone: { of: [], clues: ["why"] },
  tin: { of: ["here", "afar"], clues: ["tinstone", "mine"] },
};
export const cluesOf = (at: Origin["at"]) => ASKS[at] ?? { of: [], clues: [] };
export const rightOf = (place: Place) => place === "ground" || place === "afar";
/** What an order begins with. */
export const firstOf = (order: Order) => (order.know ? "know" : order.trial ? "trial" : "mix");
