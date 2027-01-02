import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import { shuffled } from "./ladder";
import { PLACES, type Place, type SizesTask, STRETCH, TOWNS } from "./sizes-item";

/** A flat map lies about sizes: the further from the equator, the more it is stretched. */
export const LEVELS = 5;
/** Two that differ by less than this are as large as each other. */
const AS = 1.05;
export type Way = "round" | "same" | "straight";
export const WAYS: readonly Way[] = ["round", "same", "straight"];
/** Nearer to the same line of longitude than this, a flat map shows the real way. */
const ALONG = 4;

/** How many times as wide, and as high, everything is there. */
export const timesAt = (lat: keyof typeof STRETCH): number => STRETCH[lat];
/** How many tiles one sees when a stretched one is cut: of one, or of all of them. */
export const looks = (task: Extract<SizesTask, { ask: "real" | "times" }>) =>
  timesAt(task.lat) ** 2 * (task.ask === "real" ? task.wide * task.high : 1);
/** The one of two that lies further from the equator, and is pushed there. */
export const movesOf = ([a, b]: readonly [Place, Place]): Place =>
  Math.abs(PLACES[a].lat) > Math.abs(PLACES[b].lat) ? a : b;
/** How many times as large one is as the other, always 1 or more. */
export const ratioOf = ([a, b]: readonly [Place, Place]) => {
  const k = PLACES[a].km / PLACES[b].km;
  return k < 1 ? 1 / k : k;
};
const same = (two: readonly [Place, Place]) => ratioOf(two) < AS;
/** The larger of two, or null when they are about the same. */
export const largerOf = (two: readonly [Place, Place]): Place | null =>
  same(two) ? null : PLACES[two[0]].km > PLACES[two[1]].km ? two[0] : two[1];
/** Everybody who goes along a line of longitude goes straight, on the map too. */
const along = (task: Extract<SizesTask, { ask: "way" }>) =>
  Math.abs(TOWNS[task.from].lon - TOWNS[task.to].lon) < ALONG;

export const rightOf = (task: SizesTask): number => {
  if (task.ask === "larger") {
    const one = largerOf(task.two);
    return one === null ? 1 : one === task.two[0] ? 0 : 2;
  }
  if (task.ask === "where") {
    const far = task.offers.map(Math.abs);
    return far.indexOf(Math.max(...far));
  }
  if (task.ask === "times") return task.offers.indexOf(looks(task));
  if (task.ask === "real") return task.offers.indexOf(task.wide * task.high);
  return along(task) ? 1 : 0;
};

/** Why the map shows it so, or how one reckons it. */
export type Reason =
  | "ends"
  | "ice"
  | "old"
  | "far"
  | "near"
  | "cold"
  | "globe"
  | "wind"
  | "hills"
  | "line"
  | "close"
  | "land"
  | `=${string}`;
/** What one finds out: the larger one, the latitude, how many, or which way is shorter. */
function toldOf(t: SizesTask): string | number {
  const right = rightOf(t);
  if (t.ask === "larger") return largerOf(t.two) ?? "same";
  return t.ask === "way" ? right : (t.offers[right] ?? 0);
}
const rules: PickRules<SizesTask, number, Reason> = {
  levels: LEVELS,
  options: () => [0, 1, 2],
  right: (task, i) => i === rightOf(task),
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    if (task.ask === "larger") return mix("ends", "ice", "old");
    if (task.ask === "where") return mix("far", "near", "cold");
    if (task.ask === "way") return along(task) ? mix("line", "close", "land") : mix("globe", "wind", "hills");
    const k = timesAt(task.lat);
    // Only one of them comes out: 2 and 2 is as much as twice 2.
    if (task.ask === "times") return mix(`=${k}×${k}`, k === 2 ? "=2+1" : `=${k}+${k}`, `=${k}×${k * 2}`);
    const all = looks(task);
    return mix(`=${all}:${k * k}`, `=${all}:${k}`, `=${all}×${k}`);
  },
  example: {
    kind: ({ ask }) => ask,
    answer: toldOf,
    // Neither is seen in it, or one would know how large it is.
    tells: (t) => (t.ask === "larger" ? [toldOf(t), ...t.two] : [toldOf(t)]),
    size: (t) =>
      t.ask === "larger" ? -ratioOf(t.two) : t.ask === "times" || t.ask === "real" ? looks(t) : 0,
    steps: () => [false, true, true],
  },
};
export type State = PickState<SizesTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Sizes extends Picks<SizesTask, number, Reason> {
  constructor(o: Options<SizesTask>) {
    super(rules, o);
  }
}
