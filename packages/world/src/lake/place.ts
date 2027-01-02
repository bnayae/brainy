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
export const views = {
  /** One walks on the ice and chooses. */
  lake: { ...over, free: true, circles: true },
} satisfies Record<string, View>;

/** Three circles, each on its own kind of ice: slush, white and clear. */
export const spots: readonly (Spot & { id: string; r: number })[] = [
  { id: "choice-0", x: -1.85, z: -6.8, r: 0 },
  { id: "choice-1", x: -1.45, z: -3.6, r: 0 },
  { id: "choice-2", x: 1.62, z: -3.6, r: 0 },
];
/** How wide each of them is when it is there. */
export const sizes: readonly number[] = [0.74, 0.62, 0.62];
/** Nobody stands in a circle that isn't there now. */
export function only(now: readonly boolean[]) {
  for (const [i, s] of spots.entries()) s.r = now[i] ? (sizes[i] ?? 0) : -1;
}
only([]);
