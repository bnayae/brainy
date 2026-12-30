import type { Point, Scenery } from "../scenery";
import court from "./court.json";
import { places } from "./places";

const roof = (...points: Point[]) => ({ stand: "roof", points });
const statue = (...points: Point[]) => ({ stand: "statue", points });

/** The street of roofs: three houses that wait for a roof, and next to them a square with three statues. */
export const rooftops: Scenery = {
  first: "roof",
  // The same rectangle as in packages/world/model/street.py.
  ground: { court, map: { x: -30, y: -26, width: 90, height: 40 } },
  gate: { part: "gate", open: 0.95 },
  walk: { x0: -12.5, x1: 42, z0: -4.9, z1: 7.4 },
  parts: {
    roof: {
      places: places.roof,
      view: { x: 0.8, half: 10.9, high: 6.85 },
      start: { x: 2.2, z: 1.4 },
      touch: { x: 0.1, z: -4.75 },
      foot: -5.6,
      sign: 0.2,
      resting: [
        roof([-2, 0], [2, 0], [-2, 2.8]),
        roof([-1.8, 0], [1.8, 0], [0, 2.9]),
        roof([-3.2, 0], [3.2, 0], [0.4, 1.75]),
      ],
    },
    // The way to the next game stands to the left of the houses. The same place as AT in packages/world/model/gate.py.
    gate: {
      places: places.gate,
      view: { x: -10.4, half: 2.95, high: 4.75 },
      start: { x: -10.4, z: 1.4 },
      touch: { x: 0, z: -4.3 },
      foot: -4.5,
      sign: 0,
      solid: { half: 2.6, z: -4.25 },
      resting: [],
    },
    statue: {
      places: places.statue,
      // A step to the right, so that the last statue doesn't stand over the B of the name on the wall.
      view: { x: 31, half: 10.9, high: 4.75 },
      start: { x: 31.8, z: 1.4 },
      touch: { x: 0, z: -2.95 },
      foot: -3.3,
      sign: 0.72,
      solid: { half: 1.6, z: -2.9 },
      resting: [
        statue([-0.4, 0], [1.5, 2.3], [-1.5, 2.9]),
        statue([-1.6, 0], [1.6, 0], [0, 2.9]),
        statue([0.3, 0], [1.6, 2.6], [-1.6, 1.1]),
      ],
    },
  },
};
