// The sizes of the street, for the game and for the street itself. Only numbers, so it costs nothing to load.
// The houses and the stands are drawn in packages/world/model/street.py at the same places.

export { ARC } from "../scenery";

/** Where each thing stands: the middle of its base, and how wide the house or the stand under it is. */
export const places = {
  roof: [
    { x: -6.6, y: 3.47, z: -6.62, width: 4 },
    { x: 0, y: 3.47, z: -6.62, width: 3.6 },
    { x: 7, y: 3.47, z: -6.62, width: 6.4 },
  ],
  gate: [{ x: -10.4, y: 0.12, z: -5, width: 1.9 }],
  statue: [
    { x: 23.5, y: 0.86, z: -4.3, width: 3.4 },
    { x: 30, y: 0.86, z: -4.3, width: 3.4 },
    { x: 36.5, y: 0.86, z: -4.3, width: 3.4 },
  ],
} as const;
