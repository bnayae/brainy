import { shuffled } from "../ladder";
import {
  LANDS,
  type Land,
  type PlatesTask,
  platesTask,
  SHORES,
  type Shore,
  SPOTS,
  type Spot,
} from "../plates-item";
import { called, offersOf, range } from "./kit";

/** So far from each other, in degrees, are three places on the map, so that nobody takes one for another. */
const APART = 25;
/** What a plate goes, at most, in centimetres: a hundred years of the quickest one. */
const MOST = 1000;
const YEARS = [10, 20, 30, 40, 50, 60, 80, 100];

const far = (a: Spot, b: Spot) => {
  const lon = Math.abs(SPOTS[a].lon - SPOTS[b].lon);
  return Math.hypot(Math.min(lon, 360 - lon), SPOTS[a].lat - SPOTS[b].lat);
};

/** How far a plate goes, and how long it takes. */
function years(random: () => number): PlatesTask[] {
  const common = { level: 3, ask: "years" as const };
  return range(2, 10).flatMap((speed) => [
    ...YEARS.flatMap((long) => {
      const right = speed * long;
      // Added up and not times, a nought too many or too few, and ten years more.
      const offers = offersOf(
        right,
        [speed + long, right * 10, right / 10, right + speed * 10],
        random,
        (n) => n > speed && n <= MOST * 10 && Number.isInteger(n),
      );
      return offers
        ? [{ ...common, id: called("far", [speed, long], right), speed, years: long, offers }]
        : [];
    }),
    ...[10, 20, 25, 30, 40, 50, 100].flatMap((right) => {
      const all = speed * right;
      // Taken away and not parted, times and not parted, and twice as long.
      const offers = offersOf(
        right,
        [all - speed, all * speed, right * 2, all],
        random,
        (n) => n > 1 && n <= MOST * 10,
      );
      return offers && all <= MOST
        ? [{ ...common, id: called("long", [speed, all], right), speed, far: all, offers }]
        : [];
    }),
  ]);
}

/** One place at the edge of a plate, and two far inside. */
function quakes(random: () => number): PlatesTask[] {
  const all = Object.keys(SPOTS) as Spot[];
  const inside = all.filter((s) => !SPOTS[s].edge);
  return all
    .filter((s) => SPOTS[s].edge)
    .flatMap((edge) =>
      inside.flatMap((a, i) =>
        inside.slice(i + 1).flatMap((b) => {
          if (Math.min(far(edge, a), far(edge, b), far(a, b)) < APART) return [];
          const spots = shuffled([edge, a, b], random) as [Spot, Spot, Spot];
          return [{ id: called("quakes", [edge, a, b]), level: 4, ask: "quakes" as const, spots }];
        }),
      ),
    );
}

/** What the plates do. Where that is so the earth settles, so there all the real places take turns. */
export function plates(random: () => number): PlatesTask[] {
  const lands = Object.keys(LANDS) as Land[];
  const shores = Object.keys(SHORES) as Shore[];
  return [
    ...lands.map((land) => ({ id: called("make", [land]), level: 0, ask: "make" as const, land })),
    ...lands.map((land) => ({ id: called("comes", [land]), level: 1, ask: "comes" as const, land })),
    ...(["sinks", "fire"] as const).flatMap((ask) =>
      shores.map((shore) => ({ id: called(ask, [shore]), level: 2, ask, shore })),
    ),
    ...years(random),
    ...quakes(random),
  ].filter((t) => platesTask.safeParse(t).success);
}
