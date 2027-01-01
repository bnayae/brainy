/** Metres: whoever stands in a circle may take so much of a step out of it, and it is still theirs. */
const HOLDS = 0.35;

/**
 * Which circle somebody is in, or -1. `far`: how far the middle of each one is, and nobody is ever in one that is
 * infinitely far. `held`: the one they were in until now. It lets go of them a little later than it took them, so that
 * somebody who slides on for a bit after stopping doesn't lose the button that was just there.
 */
export function inside(far: readonly number[], reach: number, held = -1): number {
  const least = Math.min(...far);
  if (least < reach) return far.indexOf(least);
  return (far[held] ?? Number.POSITIVE_INFINITY) < reach + HOLDS ? held : -1;
}
