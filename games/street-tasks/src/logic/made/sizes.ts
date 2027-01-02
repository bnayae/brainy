import { largerOf, movesOf, ratioOf, timesAt } from "../sizes";
import { PLACES, type Place, type SizesTask, STRETCH, sizesTask, TOWNS, type Town } from "../sizes-item";
import { called, offersOf, one, range, several, together } from "./kit";

type Lat = keyof typeof STRETCH;
const LATS = Object.keys(STRETCH).map(Number) as Lat[];
/** Two countries are both seen on the map, and one of them is pushed a good way up or down. */
const SIDE = 110;
const PUSH = 20;
/** One isn't so much larger that nobody has to ask, and where they aren't the same one sees which one is larger. */
const MOST = 15;
const clear = (k: number) => k < 1.03 || k > 1.07;
/** Small enough to be pushed anywhere, and near the equator, where the map shows it as it is. */
const PUSHED: readonly Place[] = ["congo", "madagascar", "kenya", "ecuador", "india", "uganda", "vietnam"];
/** Where it is pushed to. The one that is furthest from the equator is clearly so, and one stands on each. */
const TO = [0, 15, 20, 30, 40, 45, 60, 65, 70, -15, -25, -35];
const FURTHER = 10;
const GAP = 15;
/** So many tiles are still counted. */
const TILES = 32;
/** So far apart are two cities, to the side, that the short way is seen to be another one. */
const WAY = [80, 140] as const;
const NORTH = 30;
const ALONG = 4;

const pairs = <V>(all: readonly V[]) => all.flatMap((a, i) => all.slice(i + 1).map((b): [V, V] => [a, b]));
const turned = <V>([a, b]: [V, V], random: () => number): [V, V] => (random() < 0.5 ? [a, b] : [b, a]);
const holds = (a: Place, b: Place) =>
  (PLACES[a].ids as readonly string[]).some((id) => (PLACES[b].ids as readonly string[]).includes(id));

function larger(random: () => number): SizesTask[] {
  return pairs(Object.keys(PLACES) as Place[])
    .filter(([a, b]) => {
      const k = ratioOf([a, b]);
      const moves = PLACES[movesOf([a, b])].lat;
      return (
        !holds(a, b) &&
        clear(k) &&
        k <= MOST &&
        Math.abs(PLACES[a].lon - PLACES[b].lon) <= SIDE &&
        Math.abs(PLACES[a].lat - PLACES[b].lat) >= PUSH &&
        Math.abs(moves) >= PUSH
      );
    })
    .map((two) => ({
      id: called("larger", two, largerOf(two) ?? "same"),
      level: 0,
      ask: "larger",
      two: turned(two, random),
    }));
}

function where(random: () => number): SizesTask[] {
  return several(36, () => {
    const land = one(PUSHED, random);
    const right = one(
      TO.filter((l) => Math.abs(l) >= 30),
      random,
    );
    const offers = together(
      right,
      [0],
      TO.filter((l) => Math.abs(l) <= Math.abs(right) - FURTHER),
      random,
      (all) => all.every((a, i) => all.every((b, k) => i === k || Math.abs(a - b) >= GAP)),
    );
    return (
      offers && {
        id: called("where", [land, ...offers], right),
        level: 1,
        ask: "where" as const,
        land,
        offers,
      }
    );
  });
}

/** How many tiles go into a stretched one, and how many there really are. */
function tiles(random: () => number): SizesTask[] {
  return LATS.flatMap((lat) => {
    const k = timesAt(lat);
    const all = k * k;
    // Only to one side, twice and not times, and once too often.
    const offers = offersOf(all, [k, k * 2, all * 2, all - k, all + k], random, (n) => n > 1);
    const times = { id: called("times", [lat]), level: 2, ask: "times" as const, lat, offers };
    const real = range(1, 3).flatMap((wide) =>
      range(1, 2).flatMap((high) => {
        const [right, seen] = [wide * high, wide * high * all];
        // As many as one sees, or parted to one side only.
        const three = offersOf(right, [seen / k, seen, right * 2, right + 1], random, (n) => n > 0);
        return three && right > 1 && seen <= TILES
          ? [
              {
                id: called("real", [lat, wide, high], right),
                level: 3,
                ask: "real" as const,
                lat,
                wide,
                high,
                offers: three,
              },
            ]
          : [];
      }),
    );
    return [...(offers ? [{ ...times, offers }] : []), ...real];
  });
}

function ways(random: () => number): SizesTask[] {
  return pairs(Object.keys(TOWNS) as Town[])
    .filter(([a, b]) => {
      const side = Math.abs(TOWNS[a].lon - TOWNS[b].lon);
      if (side < ALONG) return Math.abs(TOWNS[a].lat - TOWNS[b].lat) >= PUSH;
      return side >= WAY[0] && side <= WAY[1] && Math.min(TOWNS[a].lat, TOWNS[b].lat) > NORTH;
    })
    .map((two) => {
      const [from, to] = turned(two, random);
      return { id: called("way", two), level: 4, ask: "way", from, to };
    });
}

/** What a flat map shows too large, for all the levels. */
export const sizes = (random: () => number): SizesTask[] =>
  [...larger(random), ...where(random), ...tiles(random), ...ways(random)].filter(
    (t) => sizesTask.safeParse(t).success,
  );
