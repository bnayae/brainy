/**
 * Ice as one meets it on a lake. Clear ice is the strong one. White ice has air in it and is about half as strong, so it
 * has to be twice as thick. Slush is crystals that swim in water, however much of it there is.
 */
export const ices = ["clear", "white", "slush"] as const;
export type Ice = (typeof ices)[number];

/**
 * How thick it has to be, in marks on the pole. They are marks of the game and not centimetres on purpose: nobody should
 * learn here when a real lake may be stepped on.
 */
const NEEDS: Record<Ice, number> = { clear: 4, white: 8, slush: Number.POSITIVE_INFINITY };
export const carries = (ice: Ice, marks: number) => marks >= NEEDS[ice];

/** What one hears when the pole knocks on it. It tells the kind, and never whether it carries. */
export const sounds: Record<Ice, "rings" | "dull" | "splash"> = {
  clear: "rings",
  white: "dull",
  slush: "splash",
};
