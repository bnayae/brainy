import corners from "./atlas.json" with { type: "json" };
import above from "./maps.json" with { type: "json" };

/** Metres on the map of the whole city: to the right, and down. The corner of the square is at 0, 0. */
export type Point = [x: number, y: number];
export interface Plot {
  left: number;
  top: number;
  wide: number;
  high: number;
}

/**
 * All the places as one city, from above. Each lies on the side of the square that its crossing is on, and the canal of
 * the square goes on into the fractions. The pictures are all taken from the same height and side, so each is as large
 * here as it is in the world. They cover each other a little at their edges, later ones on top, and the soft picture
 * `around.webp` lies over their edges and wherever there is nothing. After a change here, model/atlas.py makes it again.
 */
export const plots: Record<string, Plot> = Object.fromEntries(
  Object.entries(corners).map(([id, [left = 0, top = 0]]) => {
    const { size, ground } = (above as unknown as Record<string, { size: Point; ground: number[][] }>)[
      id
    ] ?? {
      size: [1, 1] as Point,
      ground: [],
    };
    const metre = 1 / metres(ground, size);
    return [id, { left, top, wide: size[0] * metre, high: size[1] * metre }];
  }),
);

/** How many dots of the picture one metre takes, from left to right, in the middle of it. */
function metres(ground: number[][], [w]: Point) {
  const [[a = 1] = [], [, e = 1, f = 0] = [], [, h = 0, i = 1] = []] = ground;
  // The row in the middle is where the second line of the ground is 0.
  return ((a / (h * (-f / e) + i)) * w) / 2;
}

/** A point of the picture of a place, from 0 to 1, on the map of the city. */
export const onAtlas = (id: string, [x, y]: readonly [number, number]): Point => {
  const p = plots[id];
  return p ? [p.left + x * p.wide, p.top + y * p.high] : [0, 0];
};

/** How far the soft picture reaches beyond the places. */
const AROUND = 24;
const all = Object.values(plots);
const [left, top] = [Math.min(...all.map((p) => p.left)), Math.min(...all.map((p) => p.top))];
/** The smallest box that holds all of them. */
export const city: Plot = {
  left,
  top,
  wide: Math.max(...all.map((p) => p.left + p.wide)) - left,
  high: Math.max(...all.map((p) => p.top + p.high)) - top,
};
export const around: Plot & { url: string } = {
  left: left - AROUND,
  top: top - AROUND,
  wide: city.wide + 2 * AROUND,
  high: city.high + 2 * AROUND,
  url: new URL("../../assets/town/maps/around.webp", import.meta.url).href,
};
