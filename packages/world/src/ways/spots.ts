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
  /** Nobody sees it as long as the place behind it isn't open: the street is as it was. */
  secret?: boolean;
  /** It is a secret: it wakes only while whoever plays there says so (`Ways.door`). */
  locked?: boolean;
  /** One sees it, and it stays closed until the game of this place opens it (`Town.unlock`). */
  waits?: boolean;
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
    sea: { x: -16.585, z: -3.9, turn: Math.PI / 2, kind: "boat", secret: true },
    math: { x: 9.4, z: 9.6, turn: -0.45, kind: "slate", locked: true },
  },
  // The yard of chalk behind that board. The way back is the back of it.
  math: {
    square: { x: 0, z: 11.8, turn: Math.PI, kind: "board" },
    times: { x: -2.85, z: -5.7, turn: 0.78, kind: "rows" },
    geometry: { x: 2.95, z: -5.7, turn: -0.78, kind: "height" },
    harbour: { x: -1.55, z: -11.4, turn: 0.16, kind: "vault" },
    fractions: { x: 1.75, z: -11.4, turn: -0.16, kind: "thirds" },
  },
  // Behind the furnace, down to where copper comes from. It opens once somebody has found that out.
  forge: {
    mine: { x: -8.35, z: -18, turn: 0.18, kind: "lift", secret: true, waits: true },
  },
  // And up again, in the cage of the upper hall (mine/place.ts).
  mine: {
    forge: { x: 6.95, z: 2.2, turn: -Math.PI / 2, kind: "hoist", waits: true },
  },
  // One knee of the bronze skeleton.
  body: {
    vessel: { x: -0.92, z: -7.2, turn: 0, kind: "vein" },
  },
};
