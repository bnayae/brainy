import { heightOf, steeper, wayOf } from "../heights";
import { type HeightsTask, heightsTask, type Island, type Top, type Unlike } from "../heights-item";
import { shuffled } from "../ladder";
import { called, offersOf, one, range, several } from "./kit";

/** So many there are at each level whenever somebody comes. */
const MANY = { shape: 12, steep: 18, climb: 30, sea: 18, side: 12 } as const;
const METRES = [50, 100, 200, 250, 500] as const;
/** A top stands so much higher or lower than the sea or a line of the map, in lines, that one sees it. */
const CLEAR = 0.45;

/** Every island is one that nobody saw before. All of it lies in its sea, and the steep side is clearly so. */
function builder(random: () => number) {
  const some = (from: number, to: number) => Math.round((from + random() * (to - from)) * 100) / 100;
  /** One top, with one steep side. To the left by itself. */
  const leans = (): Island => [
    {
      x: some(-0.27, -0.17),
      z: some(-0.05, 0.09),
      high: some(3.3, 4.8),
      left: some(0.27, 0.35),
      right: some(0.68, 0.79),
      deep: some(0.6, 0.76),
    },
  ];
  /** One top that is as steep everywhere. */
  const even = (): Island => {
    const wide = some(0.5, 0.55);
    return [
      {
        x: some(-0.03, 0.03),
        z: some(-0.04, 0.09),
        high: some(3.4, 4.8),
        left: wide,
        right: wide,
        deep: some(0.6, 0.72),
      },
    ];
  };
  /** Two tops, the left one so high and the right one so high. */
  const two = (a: number, b: number): Island => [
    {
      x: some(-0.45, -0.4),
      z: some(-0.08, 0.12),
      high: a,
      left: 0.42,
      right: some(0.44, 0.5),
      deep: some(0.5, 0.6),
    },
    {
      x: some(0.4, 0.45),
      z: some(-0.08, 0.12),
      high: b,
      left: some(0.44, 0.49),
      right: 0.42,
      deep: some(0.5, 0.6),
    },
  ];
  const low = () => some(1.5, 2.3);
  const high = () => some(3.5, 4.6);
  return { some, leans, even, two, low, high };
}
const flipped = (tops: Island): Island =>
  tops.map((t): Top => ({ ...t, x: t.x ? -t.x : 0, left: t.right, right: t.left }));
const written = (tops: Island) => tops.flatMap(({ x, z, high }) => [x, z, high]);

/** Another island and its map, a way up, or the sea that rises, every time somebody comes. */
export function heights(random: () => number): HeightsTask[] {
  const { some, leans, even, two, low, high } = builder(random);
  const either = (tops: Island) => (random() < 0.5 ? tops : flipped(tops));

  /** One that is meant and two others: its own mirror, and one that has more tops or fewer. */
  const three = (ask: "shape" | "side", level: number, i: number) => {
    const single = i % 2 === 0;
    const tops = either(single ? leans() : two(low(), high()));
    const others = shuffled<{ tops: Island; unlike: Unlike }>(
      [
        { tops: flipped(tops), unlike: single ? "steep" : "high" },
        { tops: single ? two(high(), high()) : even(), unlike: "tops" },
      ],
      random,
    );
    return {
      id: called(ask, written(tops)),
      level,
      ask,
      tops,
      others,
      spot: Math.floor(random() * 3),
    } as HeightsTask;
  };
  const counted = (make: (i: number) => HeightsTask | null) => {
    let i = 0;
    return () => make(i++);
  };
  const all = [
    ...several(
      MANY.shape,
      counted((i) => three("shape", 0, i)),
    ),
    ...several(
      MANY.steep,
      counted((i) => {
        // The left one, neither, and the right one, as often.
        const tops = [leans(), even(), flipped(leans())][i % 3] as Island;
        const task = {
          id: called("steep", written(tops)),
          level: 1,
          ask: "steep" as const,
          tops,
          ways: [some(2.3, 2.52), some(0.62, 0.8)] as [number, number],
        };
        return steeper(task) === i % 3 ? task : null;
      }),
    ),
    ...several(MANY.climb, () => {
      const tops = either(random() < 0.3 ? even() : leans());
      const line = one([2, 3, 4, 5], random);
      const metres = one(METRES, random);
      const way = some(0.85, 2.55);
      const offers = offersOf(
        line * metres,
        [(line - 1) * metres, (line + 1) * metres, line + metres],
        random,
        () => true,
      );
      const [shore, flag] = wayOf(tops, way, line);
      // The flag stands on its line, and not on the top itself.
      const good = (tops[0]?.high ?? 0) > line + 0.1 && Math.abs(heightOf(tops, ...flag) - line) < 0.004;
      return offers && good && shore
        ? {
            id: called("climb", [...written(tops), way, line, metres], line * metres),
            level: 2,
            ask: "climb" as const,
            tops,
            way,
            line,
            metres,
            offers,
          }
        : null;
    }),
    ...several(
      MANY.sea,
      counted((i) => {
        const up = one([2, 3], random);
        const left = (i % 3) + 1;
        const tall = () => some(up + CLEAR, 4.9);
        const drowned = () => some(1.4, up - CLEAR + 0.1);
        const tops: Island =
          left < 3 && random() < 0.4
            ? two(...(shuffled([tall(), left === 2 ? tall() : drowned()], random) as [number, number]))
            : shuffled(
                range(1, 3).map((n) => (n <= left ? tall() : drowned())),
                random,
              ).map(
                (h, n): Top => ({
                  x: [some(-0.56, -0.53), some(-0.01, 0.04), some(0.53, 0.57)][n] ?? 0,
                  z: [some(0.13, 0.18), some(-0.31, -0.24), some(0.17, 0.23)][n] ?? 0,
                  high: h,
                  left: 0.33,
                  right: 0.33,
                  deep: 0.46,
                }),
              );
        const metres = one(METRES, random);
        // Each of them stands by itself, so there is an island for every top that is higher. A test counts them.
        return tops.filter((t) => t.high > up).length === left
          ? {
              id: called("sea", [...written(tops), up, metres]),
              level: 3,
              ask: "sea" as const,
              tops,
              up,
              metres,
            }
          : null;
      }),
    ),
    ...several(
      MANY.side,
      counted((i) => three("side", 4, i)),
    ),
  ];
  return all.filter((t) => heightsTask.safeParse(t).success);
}
