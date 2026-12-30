import type { Point, Scenery } from "../scenery";
import { places } from "./places";

const roof = (...points: Point[]) => ({ stand: "roof", points });
const statue = (...points: Point[]) => ({ stand: "statue", points });

/** The street of roofs: three houses that wait for a roof, and next to them a square with three statues. */
export const rooftops: Scenery = {
  first: "roof",
  walk: { x0: -12.5, x1: 42, z0: -4.9, z1: 7.4 },
  parts: {
    roof: {
      places: places.roof,
      view: { x: 0.8, half: 10.9, high: 6.85, besideButtons: 0 },
      start: { x: 2.2, z: 1.4 },
      touch: { x: 0.1, z: -4.75 },
      foot: -5.6,
      resting: [
        roof([-2, 0], [2, 0], [-2, 2.8]),
        roof([-1.8, 0], [1.8, 0], [0, 2.9]),
        roof([-3.2, 0], [3.2, 0], [0.4, 1.75]),
      ],
    },
    statue: {
      places: places.statue,
      // The buttons on the right of a phone take more room than the stick on the left.
      view: { x: 30, half: 10.9, high: 4.75, besideButtons: 1 },
      start: { x: 31.4, z: 1.4 },
      touch: { x: 0, z: -2.95 },
      foot: -3.3,
      solid: { half: 1.6, z: -2.9 },
      resting: [
        statue([-0.4, 0], [1.5, 2.3], [-1.5, 2.9]),
        statue([-1.6, 0], [1.6, 0], [0, 2.9]),
        statue([0.3, 0], [1.6, 2.6], [-1.6, 1.1]),
      ],
    },
  },
  middle: center,
};

/** The middle of the circle inside a triangle: always well within it. */
export function center(p: readonly Point[]): Point {
  const [a, b, c] = p as [Point, Point, Point];
  const la = Math.hypot(b[0] - c[0], b[1] - c[1]);
  const lb = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const s = la + lb + lc;
  return [(a[0] * la + b[0] * lb + c[0] * lc) / s, (a[1] * la + b[1] * lb + c[1] * lc) / s];
}
