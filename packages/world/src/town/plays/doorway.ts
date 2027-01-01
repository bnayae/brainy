/** To the right of the middle of a door, and over the ground, in metres. */
export type Point = readonly [x: number, y: number];

/** How thick the frame of a door is to the side. */
export const THICK = 0.22;
/** What stops one at a post: round, so that whoever walks into it slides past it into the opening. */
export const POST = 0.02;
/** How much of the way to its opening the circle goes. All of it would push two of them together. */
const SHIFTS = 0.7;

/**
 * Where one goes through a door, by its first two corners, which stand on the ground. Some doors stand on a side that
 * isn't under their middle: the circle lies before the opening, so that one goes straight on from it and through.
 */
export function doorway(corners: readonly Point[]): { circle: number; posts: readonly [number, number] } {
  const [left, right] = [corners[0]?.[0] ?? 0, corners[1]?.[0] ?? 0];
  return { circle: ((left + right) / 2) * SHIFTS, posts: [left - THICK * 0.8, right + THICK * 0.8] };
}
