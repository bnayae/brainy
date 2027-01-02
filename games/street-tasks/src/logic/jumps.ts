/**
 * Jumps that count: each comes down on the next one of something, so that one counts them instead of walking. They are
 * always one more way to get there, and never tell which one is right.
 */
/** Nearer than this to one of them, in parts, one counts as standing on it. */
const ON = 0.2;
/** From here on a side is meant, and not something between two. */
const SURE = 0.6;

/** The next one of `of` parts on the way from 0 to 1, or the one before. Null: it is the last one, or there are no parts. */
export function nextPart(at: number, of: number, way: 1 | -1): number | null {
  if (!of) return null;
  const parts = at * of;
  const next = way > 0 ? Math.floor(parts + ON) + 1 : Math.ceil(parts - ON) - 1;
  return next < 0 || next > of ? null : next / of;
}
/** To which side one looks: to the right (1, 0), to the left, towards oneself (0, 1) or away. Null: between two. */
export function sideOfTurn(turn: number): readonly [x: 1 | -1 | 0, z: 1 | -1 | 0] {
  const [x, z] = [Math.sin(turn), Math.cos(turn)];
  return Math.abs(x) > Math.abs(z) ? [x > 0 ? 1 : -1, 0] : [0, z > 0 ? 1 : -1];
}
/** Along the line itself: 1 to the right, -1 to the left. Null: one looks across it. */
export const along = (turn: number): 1 | -1 | null =>
  Math.abs(Math.sin(turn)) < SURE ? null : Math.sin(turn) > 0 ? 1 : -1;
