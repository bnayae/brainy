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

interface Above {
  size: Point;
  ground: number[][];
  gates: Record<string, Point>;
}
/** How much of a place lies under the one beside it. */
const UNDER = 3.5;

/**
 * All the places as one city, from above. Each lies on the side of the square that its crossing is on, and the canal of
 * the square goes on into the fractions. The pictures are all taken from the same height and side, so each is as large
 * here as it is in the world. They cover each other a little at their edges, later ones on top, and the soft picture
 * `around.webp` lies over their edges and wherever there is nothing. A new place that has no corner in atlas.json finds
 * one by itself. After a change here, model/atlas.py makes the soft picture again, and maps.mjs runs it.
 */
export function joined(
  maps: Record<string, Above>,
  corners: Record<string, readonly number[]>,
): Record<string, Plot> {
  const size = ({ size: [w, h], ground }: Above) => {
    const metre = 1 / metres(ground, [w, h]);
    return { wide: w * metre, high: h * metre };
  };
  const out: Record<string, Plot> = {};
  for (const [id, [left = 0, top = 0]] of Object.entries(corners)) {
    const map = maps[id];
    if (map) out[id] = { left, top, ...size(map) };
  }
  // The others go beside what is there, as close as there is room to the gate that leads to them.
  for (const [id, map] of Object.entries(maps)) {
    if (out[id]) continue;
    const [home, gate] = Object.entries(maps)
      .filter(([to]) => out[to])
      .map(([to, { gates }]) => [out[to], gates[id]] as const)
      .find(([, gate]) => gate) ?? [Object.values(out)[0], [0.5, 0.5] as Point];
    const { wide, high } = size(map);
    if (!home || !gate) {
      out[id] = { left: 0, top: 0, wide, high };
      continue;
    }
    const from: Point = [home.left + gate[0] * home.wide, home.top + gate[1] * home.high];
    const all = Object.values(out);
    const far = (p: Plot) =>
      Math.hypot(
        from[0] - Math.min(Math.max(from[0], p.left), p.left + wide),
        from[1] - Math.min(Math.max(from[1], p.top), p.top + high),
      ) +
      Math.hypot(p.left + wide / 2 - from[0], p.top + high / 2 - from[1]) / 10;
    const lefts = all.flatMap((q) => [q.left - wide + UNDER, q.left + q.wide - UNDER]);
    const tops = all.flatMap((q) => [q.top - high + UNDER, q.top + q.high - UNDER]);
    const free = [...lefts, from[0] - wide / 2]
      .flatMap((left) => [...tops, from[1] - high / 2].map((top): Plot => ({ left, top, wide, high })))
      .filter((p) => {
        const shared = all
          .map((q) => [
            Math.min(p.left + wide, q.left + q.wide) - Math.max(p.left, q.left),
            Math.min(p.top + high, q.top + q.high) - Math.max(p.top, q.top),
          ])
          .filter(([x = 0, y = 0]) => x > 0 && y > 0);
        return (
          shared.every((s) => Math.min(...s) < UNDER + 0.01) &&
          // It meets one of them along a side, and not only at a corner.
          shared.some((s) => Math.max(...s) > 2 * UNDER)
        );
      });
    out[id] = free.reduce((a, b) => (far(b) < far(a) ? b : a));
  }
  return out;
}
export const plots = joined(above as unknown as Record<string, Above>, corners);

/**
 * Where the places stand on the map of the whole world, in columns and rows. One that has no spot of its own yet takes the
 * free one that is most on the same side of the others as it is in the city.
 */
export function seats(
  taken: Record<string, Point>,
  columns: number,
  city: Record<string, Plot> = plots,
): Record<string, Point> {
  const out = { ...taken };
  for (const [id, p] of Object.entries(city)) {
    if (out[id]) continue;
    const used = new Set(Object.values(out).map(String));
    const middle = ({ left, top, wide, high }: Plot): Point => [left + wide / 2, top + high / 2];
    const cost = (at: Point) =>
      Object.entries(city).reduce((sum, [to, q]) => {
        const there = out[to];
        if (!there) return sum;
        const way = [0, 1].map((k) => (middle(p)[k] as number) - (middle(q)[k] as number)) as Point;
        // What is further away says less.
        const near = 1 / (10 + Math.hypot(...way));
        const turn = Math.atan2(way[1], way[0]) - Math.atan2(at[1] - there[1], at[0] - there[0]);
        return (
          sum + near * (1 - Math.cos(turn)) + Math.hypot(at[0] - there[0], at[1] - there[1]) * near * 0.3
        );
      }, 0);
    const rows = Math.max(...Object.values(out).map(([, y]) => y)) + 2;
    const free = Array.from(
      { length: columns * rows },
      (_, i): Point => [i % columns, Math.floor(i / columns)],
    ).filter((at) => !used.has(String(at)));
    out[id] = free.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }
  return out;
}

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
/** The plain city under all of it, a picture that repeats (model/roofs.py), and how much of the map it covers each time. */
export const roofs = {
  url: new URL("../../assets/town/maps/roofs.webp", import.meta.url).href,
  wide: 42,
  high: 36,
};
