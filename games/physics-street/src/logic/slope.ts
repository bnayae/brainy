/** What a wooden box lies on, on a board that rises at one end. */
export const layers = ["ice", "wood", "rubber", "smooth", "rough", "coarse"] as const;
export type Layer = (typeof layers)[number];

/**
 * How much of the weight that presses on it holds it there, while it stands and while it slides. Ice on wood is .05, wood
 * on wood .5 and .3, and rubber on a dry road .9 and about .7. The three kinds of planed wood are between .25 and .7.
 */
const HOLDS: Record<Layer, readonly [stands: number, slides: number]> = {
  ice: [0.05, 0.03],
  wood: [0.5, 0.3],
  rubber: [0.9, 0.7],
  smooth: [0.25, 0.18],
  rough: [0.5, 0.3],
  coarse: [0.7, 0.5],
};
const degrees = (holds: number) => (Math.atan(holds) * 180) / Math.PI;
/**
 * From which angle on it slides. Its weight pulls it down with `sin`, and presses it to the board with `cos`, so that it
 * begins where their ratio is what holds it. How heavy it is falls out of it.
 */
export const slips = (on: Layer) => degrees(HOLDS[on][0]);
/** Under this angle what slides already comes to a stop. */
export const stops = (on: Layer) => degrees(HOLDS[on][1]);
/** To what the board is lowered while it slides: it wouldn't have begun there, and doesn't stop there either. */
export const LOWER = 21;
/** The marks that one may set, in degrees. */
export const MARKS = { low: 12, mid: 27, high: 42 } as const;
