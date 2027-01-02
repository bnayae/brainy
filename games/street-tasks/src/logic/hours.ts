import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { CITIES, type HoursTask, PER_HOUR, SKY } from "./hours-item";
import { shuffled } from "./ladder";

/** The hours of the world: the sun stands over one line of the map, and every other line has an hour of its own. */
export const LEVELS = 5;
const DAY = 24;
/** An hour of the day, from 0 and under 24. */
export const inDay = (hour: number) => ((hour % DAY) + DAY) % DAY;
/** The line over which the sun stands. */
export const noonOf = (task: HoursTask): number =>
  task.ask === "sky" ? task.noon : task.ask === "hour" ? task.from + (SKY.noon - task.now) * PER_HOUR : 0;
/** The hour by the sun on a line. To the east it is later. */
export const sunAt = (task: HoursTask, lon: number) => inDay(SKY.noon + (lon - noonOf(task)) / PER_HOUR);
/** The three lines that one chooses from. */
export const linesOf = (task: HoursTask): number[] =>
  task.ask === "clock" ? task.offers.map((c) => CITIES[c].lon) : task.offers;
/** What the clock shows in each of the three, as noon is in Greenwich. Elsewhere it is asked by the sun. */
export const clockAt = (task: HoursTask, i: number): number | null => {
  if (task.ask !== "clock") return null;
  const city = CITIES[task.offers[i] ?? "london"];
  return inDay(SKY.noon + city.ahead);
};
/** How far the clock is from the sun, in hours. */
export const offBy = (task: HoursTask, i: number): number => {
  const clock = clockAt(task, i);
  return clock === null ? 0 : Math.abs(clock - sunAt(task, linesOf(task)[i] ?? 0));
};
export const rightOf = (task: HoursTask): number => {
  if (task.ask === "clock") {
    const all = task.offers.map((_, i) => offBy(task, i));
    return all.indexOf(Math.max(...all));
  }
  const want = task.ask === "sky" ? SKY[task.sky] : task.want;
  return linesOf(task).findIndex((lon) => sunAt(task, lon) === want);
};
/** "9:00", or "17:50": what isn't a whole hour is said to five minutes, because the sun itself isn't more exact. */
export const say = (hour: number) => {
  const all = Math.round((hour * 60) / 5) * 5;
  const m = all % 60;
  return `${Math.floor(all / 60) % DAY}:${m < 10 ? "0" : ""}${m}`;
};

/** How one knows it: to which side it is later, how many degrees an hour is, how it is reckoned, or why a clock is different. */
export type Reason = "later" | "same" | "earlier" | "chosen" | "broken" | "fast" | `=${string}`;
/** What one finds out: to which side and how far the sky is so, which line has that hour, or which city it is. */
function toldOf(task: HoursTask): string {
  const right = rightOf(task);
  return task.ask === "clock"
    ? `${task.offers[right]}`
    : task.ask === "sky"
      ? task.sky
      : `${linesOf(task)[right]}`;
}
const rules: PickRules<HoursTask, number, Reason> = {
  levels: LEVELS,
  options: (task) => task.offers.map((_, i) => i),
  right: (task, i) => i === rightOf(task),
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    if (task.ask === "clock") return mix("chosen", "broken", "fast");
    if (task.ask === "sky") return mix("later", "same", "earlier");
    if (task.level === 1) return mix("=360:24", "=360:12", "=24:12");
    const far = (linesOf(task)[rightOf(task)] ?? 0) - task.from;
    const [sign, other] = far > 0 ? ["+", "−"] : ["−", "+"];
    const deg = Math.abs(far);
    return mix(
      `=${task.now}${sign}${deg}:${PER_HOUR}`,
      `=${task.now}${other}${deg}:${PER_HOUR}`,
      `=${task.now}${sign}${deg}:10`,
    );
  },
  example: {
    kind: (t) => (t.ask === "hour" ? `hour ${t.level === 1}` : t.ask),
    answer: toldOf,
    tells: (t) => [toldOf(t)],
    size: (t) =>
      t.ask === "hour"
        ? Math.abs((linesOf(t)[rightOf(t)] ?? 0) - t.from)
        : t.ask === "sky"
          ? // Where it rises and sets one reckons, and noon is only where the sun stands.
            t.sky === "rise" || t.sky === "set"
            ? 0
            : 1
          : offBy(t, rightOf(t)),
    steps: () => [false, false, true],
  },
};
export type State = PickState<HoursTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Hours extends Picks<HoursTask, number, Reason> {
  constructor(o: Options<HoursTask>) {
    super(rules, o);
  }
}
