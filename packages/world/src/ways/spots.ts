import type { kinds } from "./kinds";

/** Where a way through stands in a place, and which one it is. The rest of the gates are the rings of steel. */
export interface WaySpot {
  x: number;
  z: number;
  /** Which way it looks: 0 is towards us. */
  turn: number;
  kind: keyof typeof kinds;
  /** It is there, and leads nowhere yet: it doesn't wake. */
  sleeps?: boolean;
}
/** By the place that they stand in, and by where they lead. */
export const spots: Record<string, Record<string, WaySpot>> = {
  square: {
    fractions: { x: -2.24, z: 24.02, turn: Math.PI, kind: "window" },
    countries: { x: -1, z: -17.5, turn: 0.05, kind: "globe" },
    geometry: { x: -10.4, z: -3.2, turn: 0.7, kind: "mirror" },
    harbour: { x: -13.6, z: 8.4, turn: 0.8, kind: "puddle" },
    biology: { x: -9.5, z: -16.5, turn: 0.5, kind: "arch" },
    languages: { x: 10.5, z: -17.5, turn: -0.55, kind: "book" },
    times: { x: 8.75, z: 24.02, turn: Math.PI, kind: "tiles" },
    forge: { x: 3.6, z: 11.4, turn: 0, kind: "cauldron" },
    physics: { x: 11.2, z: -7.8, turn: -0.85, kind: "cradle" },
    chemistry: { x: 4.6, z: -18.6, turn: 0, kind: "atom" },
  },
  // One knee of the bronze skeleton.
  body: {
    vessel: { x: -0.92, z: -7.2, turn: 0, kind: "vein" },
  },
};
