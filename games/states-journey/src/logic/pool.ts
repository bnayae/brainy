/**
 * The strange pool: grains of starch, close together in water. Where it is struck they lock for a moment and carry, and
 * then it flows again. A foot that had stopped stayed up for about a quarter of a second in the experiment that this
 * follows, and sank slowly afterwards.
 */
export const HARD_MS = 250;
/** How fast a foot goes down afterwards, in parts of the depth of the pool each second. */
const SINKS = 0.5;
/** Deeper than this, and one has to get out first. */
const STUCK = 0.3;

/** How deep a foot is, from 0 on the top to 1 on the floor, so long after it struck. */
export const depth = (ms: number) => Math.min(1, (Math.max(0, ms - HARD_MS) / 1000) * SINKS);
/** How hard it is under the foot, from 1 to 0, for whoever draws it. */
export const hardness = (ms: number) => Math.max(0, 1 - Math.max(0, ms - HARD_MS / 2) / (HARD_MS * 2));
/** Comes over, if no foot rests too long. Otherwise at which step one stands in it. */
export function crosses(rests: readonly number[]): { over: boolean; at: number } {
  const at = rests.findIndex((ms) => depth(ms) >= STUCK);
  return { over: at < 0, at: at < 0 ? rests.length : at };
}
/** A foot that is torn out is struck from the other side: it locks around it. Drawn slowly, it comes. */
export const comesOut = (pull: "fast" | "slow") => pull === "slow";
