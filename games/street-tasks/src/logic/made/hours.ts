import { clockAt, offBy, rightOf } from "../hours";
import { APART, CITIES, type City, type HoursTask, hoursTask, PER_HOUR, SKY, type Sky } from "../hours-item";
import { shuffled } from "../ladder";
import { called, range, together } from "./kit";

/** The lines that are far enough from both ends of the map. */
const ENDS = [-165, 210] as const;
const lines = range(ENDS[0] / PER_HOUR, ENDS[1] / PER_HOUR).map((n) => n * PER_HOUR);
/** So much of the world is seen at once, with the line from which one reckons and without it. */
const SEEN = { sky: 180, hour: 195 } as const;
/** So far to each side of the line of noon it is that in the sky. */
const SIDES: Readonly<Record<Sky, readonly number[]>> = {
  rise: [-90],
  set: [90],
  noon: [0],
  midnight: [-180, 180],
};
/** By how much the clock that is furthest from the sun is further than the next one, in hours: whoever looks sees it. */
const CLEAR = 0.6;

const span = (all: readonly number[]) => Math.max(...all) - Math.min(...all);
const apart = (all: readonly number[]) =>
  all.every((a, i) => all.every((b, k) => i === k || Math.abs(a - b) >= APART));
const inOrder = (all: readonly number[]) => [...all].sort((a, b) => a - b);

/** Where the sun rises, sets, or stands highest. The usual mistake is the other side. */
function skies(random: () => number): HoursTask[] {
  return lines.flatMap((noon) =>
    (Object.keys(SKY) as Sky[]).flatMap((sky) =>
      SIDES[sky].flatMap((side) => {
        const right = noon + side;
        // Noon is where one sees the sun, so it is asked less often than where it rises and sets.
        if (!lines.includes(right) || (side % 180 === 0 && noon % 45)) return [];
        const offers = together(
          right,
          [noon - side, noon, noon + 90, noon - 90].filter((l) => l !== right && lines.includes(l)),
          lines,
          random,
          (all) => apart(all) && span(all) <= SEEN.sky && span(all) < 360,
        );
        return offers
          ? [
              {
                id: called("sky", [noon, sky]),
                level: 0,
                ask: "sky" as const,
                noon,
                sky,
                offers: inOrder(offers),
              },
            ]
          : [];
      }),
    ),
  );
}

/** Where it is another hour. `froms`: from where one reckons. `nows`: from which hours, and there may be others for each place. */
function others(
  level: number,
  froms: readonly number[],
  nows: () => readonly number[],
  random: () => number,
): HoursTask[] {
  return froms.flatMap((from) =>
    nows().flatMap((now) =>
      [...range(-10, -3), ...range(3, 10)].flatMap((hours) => {
        const [want, far] = [now + hours, hours * PER_HOUR];
        const right = from + far;
        // Over midnight it would be another day, and that is another question.
        if (want < 0 || want > 23 || !lines.includes(right)) return [];
        const offers = together(
          right,
          // To the other side, or ten degrees an hour and not fifteen, as near as there is a line.
          [from - far, from + Math.round((hours * 10) / PER_HOUR) * PER_HOUR].filter((l) =>
            lines.includes(l),
          ),
          lines,
          random,
          (all) => !all.includes(from) && apart(all) && span([...all, from]) <= SEEN.hour,
        );
        return offers
          ? [
              {
                id: called("hour", [from, now, want]),
                level,
                ask: "hour" as const,
                from,
                now,
                want,
                offers: inOrder(offers),
              },
            ]
          : [];
      }),
    ),
  );
}

/** Three cities, and in one of them the clock is clearly further from the sun than in the others. */
function clocks(): HoursTask[] {
  const all = (Object.keys(CITIES) as City[]).sort((a, b) => CITIES[a].lon - CITIES[b].lon);
  return all.flatMap((a, i) =>
    all.slice(i + 1).flatMap((b, k) =>
      all.slice(i + k + 2).flatMap((c) => {
        const offers = [a, b, c];
        if (!apart(offers.map((city) => CITIES[city].lon))) return [];
        if (span(offers.map((city) => CITIES[city].lon)) > SEEN.sky) return [];
        const task = { id: called("clock", offers), level: 4, ask: "clock", offers } as HoursTask;
        const [first = 0, second = 0] = offers.map((_, n) => offBy(task, n)).sort((p, q) => q - p);
        return clockAt(task, rightOf(task)) !== null && first - second > CLEAR ? [task] : [];
      }),
    ),
  );
}

/** They are the same whenever somebody comes, so they are worked out once. */
let all: readonly HoursTask[] | undefined;
const sameClocks = () => {
  all ??= clocks();
  return all;
};

/** What the hour is on another line of the map, for all the levels. */
export function hours(random: () => number): HoursTask[] {
  const froms = lines.filter((l) => l && l >= -135 && l <= 150);
  return [
    ...skies(random),
    ...others(1, [0], () => [12], random),
    ...others(2, froms, () => [12], random),
    ...others(
      3,
      [0, ...froms],
      // Some of the hours of the day, and others the next time.
      () =>
        shuffled(
          range(0, 23).filter((n) => n !== SKY.noon),
          random,
        ).slice(0, 4),
      random,
    ),
    ...sameClocks(),
  ].filter((t) => hoursTask.safeParse(t).success);
}
