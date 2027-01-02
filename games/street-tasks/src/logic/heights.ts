import { type Kept, keptOf as kept, type Options } from "./fractions/flow";
import { type PickRules, type PickState, Picks } from "./fractions/picks";
import type { HeightsTask, Island, Top } from "./heights-item";
import { shuffled } from "./ladder";

/** An island and its map: each line of it goes where the land is as high. */
export const LEVELS = 5;
/** How much higher than wide the island lies, so that a way counts the same to each side. */
const ROUND = 0.77;
/** Two tops that meet are joined softly. */
const SOFT = 0.5;
/** Ways whose lengths differ by less than this are as steep as each other. */
const AS = 1.2;

/** How high it is there because of one top, in lines above the sea. The shore isn't a circle: it goes in and out a little. */
function under({ x, z, high, left, right, deep }: Top, px: number, pz: number) {
  const [dx, dz] = [px - x, (pz - z) * ROUND];
  const a = Math.atan2(dz, dx);
  const rough = 1 + 0.05 * Math.sin(3 * a + x * 9) + 0.035 * Math.sin(5 * a + z * 11 + 1);
  return high * (1 - Math.hypot(dx / (dx < 0 ? left : right), dz / (deep * ROUND)) * rough);
}
export function heightOf(tops: Island, x: number, z: number): number {
  let all = Number.NEGATIVE_INFINITY;
  for (const t of tops) {
    const one = under(t, x, z);
    const near = Math.max(0, SOFT - Math.abs(one - all)) ** 2 / (4 * SOFT);
    all = Math.max(all, one) + near;
  }
  return all;
}
export type Point = readonly [x: number, z: number];
/** The first place on the way from the sea to a top, at this angle, that is so high. */
export function reaches(tops: Island, angle: number, high: number): Point {
  const { x, z } = tops[0] ?? { x: 0, z: 0 };
  const at = (k: number): Point => [x + Math.cos(angle) * k, z + (Math.sin(angle) * k) / ROUND];
  const over = (k: number) => heightOf(tops, ...at(k)) >= high;
  let k = 0;
  while (k < 2 && over(k + 0.01)) k += 0.01;
  let [a, b] = [k, k + 0.01];
  for (let i = 0; i < 12; i++) {
    const m = (a + b) / 2;
    if (over(m)) a = m;
    else b = m;
  }
  return at(a);
}
/** A way from the shore up to a line, or to the top. */
export function wayOf(tops: Island, angle: number, line?: number): readonly [Point, Point] {
  const top = tops[0];
  return [
    reaches(tops, angle, 0),
    line === undefined && top ? [top.x, top.z] : reaches(tops, angle, line ?? 0),
  ];
}
const long = ([a, b]: readonly [Point, Point]) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * ROUND);
/** What was counted already: whoever looks for another one like it asks about all of them. */
const counted = new WeakMap<Island, Map<number, number>>();
/** How many islands are left when the sea stands so high. */
export function leftOf(tops: Island, up: number): number {
  const known = counted.get(tops) ?? new Map<number, number>();
  const many = known.get(up) ?? count(tops, up);
  counted.set(tops, known.set(up, many));
  return many;
}
function count(tops: Island, up: number) {
  const [W, D] = [90, 70];
  const dry = Array.from(
    { length: W * D },
    (_, i) => heightOf(tops, ((i % W) / (W - 1)) * 2 - 1, (Math.floor(i / W) / (D - 1)) * 2 - 1) > up,
  );
  let many = 0;
  for (let i = 0; i < dry.length; i++) {
    if (!dry[i]) continue;
    many++;
    const next = [i];
    while (next.length) {
      const n = next.pop() as number;
      if (!dry[n]) continue;
      dry[n] = false;
      const c = n % W;
      if (c) next.push(n - 1);
      if (c < W - 1) next.push(n + 1);
      if (n >= W) next.push(n - W);
      if (n < W * (D - 1)) next.push(n + W);
    }
  }
  return many;
}
/** The steeper of two ways: 0 for the first, 2 for the second, and 1 when they are about the same. */
export function steeper({ tops, ways }: Extract<HeightsTask, { ask: "steep" }>) {
  const [a, b] = [long(wayOf(tops, ways[0])), long(wayOf(tops, ways[1]))];
  return Math.max(a, b) / Math.min(a, b) < AS ? 1 : a < b ? 0 : 2;
}
export const rightOf = (task: HeightsTask): number => {
  switch (task.ask) {
    case "shape":
    case "side":
      return task.spot;
    case "steep":
      return steeper(task);
    case "climb":
      return task.offers.indexOf(task.line * task.metres);
    case "sea":
      return leftOf(task.tops, task.up) - 1;
  }
};
/** The three islands that one chooses from, and in what each of the others is unlike it. */
export const threeOf = (task: Extract<HeightsTask, { ask: "shape" | "side" }>) => {
  const all: { tops: Island; unlike?: (typeof task.others)[number]["unlike"] }[] = [...task.others];
  all.splice(task.spot, 0, { tops: task.tops });
  return all;
};

/** What a line is, how one sees it on a map, or how one reckons it. */
export type Reason =
  | "level"
  | "path"
  | "river"
  | "dense"
  | "wide"
  | "long"
  | "even"
  | "color"
  | "flag"
  | "count"
  | "broad"
  | "paper"
  | `=${string}`;
/** What one finds out. Every island has a map of its own, and nobody knows one from the map of another. */
function toldOf(task: HeightsTask): string | number {
  const right = rightOf(task);
  return task.ask === "climb"
    ? (task.offers[right] ?? 0)
    : task.ask === "shape" || task.ask === "side"
      ? task.id
      : right;
}
const rules: PickRules<HeightsTask, number, Reason> = {
  levels: LEVELS,
  options: () => [0, 1, 2],
  right: (task, i) => i === rightOf(task),
  reasons(task, random) {
    const mix = (right: Reason, ...others: Reason[]) => {
      const all = shuffled([right, ...others], random);
      return { all, right: all.indexOf(right) };
    };
    switch (task.ask) {
      case "shape":
        return mix("level", "path", "river");
      case "steep":
        return steeper(task) === 1 ? mix("even", "color", "flag") : mix("dense", "wide", "long");
      case "climb":
        return mix(
          `=${task.line}×${task.metres}`,
          `=${task.line}+${task.metres}`,
          `=${task.metres}:${task.line}`,
        );
      case "sea": {
        const [sea, m] = [task.up * task.metres, task.metres];
        return mix(`=${sea}:${m}`, `=${sea}-${m}`, `=${sea}+${m}`);
      }
      case "side":
        return mix("count", "broad", "paper");
    }
  },
  example: {
    kind: ({ ask }) => ask,
    answer: toldOf,
    tells: (t) => [toldOf(t)],
    size: (t) => (t.ask === "climb" ? t.line : t.ask === "sea" ? t.up : t.tops.length),
    // An island is seen first, then in its map, and then with the sea that comes up to a line of it.
    steps: () => [false, false, true],
  },
};
export type State = PickState<HeightsTask, Reason>;
export const keptOf = (value: unknown): Kept => kept(value, LEVELS - 1);
export class Heights extends Picks<HeightsTask, number, Reason> {
  constructor(o: Options<HeightsTask>) {
    super(rules, o);
  }
}
