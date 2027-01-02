import type { Spot, View } from "../town/live";
import type { TownPlace } from "../town/places";

/** The lake that froze at night. It belongs to a game, so it isn't one of the places that one only walks in. */
export const lake: TownPlace = {
  id: "lake",
  title: "מסע בהר",
  summary: "אגם שקפא, ורק דרך אחת מחזיקה",
  file: new URL("../../assets/town/lake/place.bin", import.meta.url).href,
  pictures: {
    land: new URL("../../assets/town/lake/land.avif", import.meta.url).href,
    // The middle again, twice as large: what a phone that is held upright sees.
    "land-core": new URL("../../assets/town/lake/land-core.avif", import.meta.url).href,
    frozen: new URL("../../assets/town/lake/frozen.avif", import.meta.url).href,
  },
  size: 520_000,
  people: { sun: "#ffe0c0", shade: "#98a2d6", edge: "#ffd6a8", bright: 0.95, from: [-0.62, 0.5, 0.4] },
};

/** The hole that was cut: its middle, and half of its width and of its length. */
export const HOLE = { x: -0.97, z: -0.2, w: 0.38, l: 0.36 };
/** Where the slush is: its middle, and half of its width and of its length. */
export const SLUSH = { x: -2.9, z: -8.5, w: 2.5, l: 3.2 };
/** Where the lantern of the heat stands. */
export const LANTERN = { x: -0.35, z: 1.06 };

const over = {
  wide: { from: [0, 2.6, 6.35], to: [0, 0.98, -3.5], fov: 38 },
  tall: { from: [0, 2.75, 6.2], to: [0.05, 0.72, -3.5], fov: 54 },
} satisfies View;
const turn = Math.PI;
export const views = {
  /** One walks on the ice and chooses. */
  lake: { ...over, free: true, circles: true },
  /** One kneels over the hole and lets its water freeze, and the lantern beside it fills. */
  hole: {
    wide: { from: [-0.1, 2.3, 4.0], to: [-0.1, 0.42, -0.1], fov: 38 },
    tall: { from: [-0.2, 2.95, 4.7], to: [-0.22, 0.42, 0], fov: 46 },
    stand: { wide: [0.5, 0.35, turn], tall: [0.5, 0.35, turn] },
  },
} satisfies Record<string, View>;

type Lies = readonly [x: number, z: number, r: number];
/** Far out each circle lies on its own kind of ice: slush, white and clear. Near the shore they only stand for words. */
const LIE: Record<"far" | "near", readonly Lies[]> = {
  far: [
    [-1.85, -6.8, 0.74],
    [-1.45, -3.6, 0.62],
    [1.62, -3.6, 0.62],
  ],
  near: [
    [1.28, -1.75, 0.5],
    [0.02, -1.75, 0.5],
    [-1.24, -1.75, 0.5],
  ],
};
/** Three circles to choose from, and the one beside the hole. */
export const spots: readonly (Spot & { id: string; r: number })[] = [
  ...[0, 1, 2].map((i) => ({ id: `choice-${i}`, x: 0, z: 0, r: -1 })),
  { id: "wheel", x: 0.5, z: 0.35, r: -1 },
];
/** How wide each of them is when it is there. */
export const sizes: number[] = [0, 0, 0, 0.42];
let there: readonly boolean[] = [];
/** Nobody stands in a circle that isn't there now. */
export function only(now: readonly boolean[]) {
  there = now;
  for (const [i, s] of spots.entries()) s.r = now[i] ? (sizes[i] ?? 0) : -1;
}
/** Far away and flat, they have their words below them. */
export const ground = { below: true };
/** Where the three of them lie now. */
export function lay(where: "far" | "near") {
  for (const [i, [x, z, r]] of LIE[where].entries()) {
    const s = spots[i];
    if (s) [s.x, s.z, sizes[i]] = [x, z, r];
  }
  ground.below = where === "far";
  only(there);
}
lay("far");
