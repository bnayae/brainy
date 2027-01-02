import type { Lately } from "@brainy/game-sdk";
import { type Beat, type Cross, type Feed, HEADS, type Round, round, wholeOf } from "./round";

type Random = () => number;
/** A time between two others, in tenths of a second. */
const time = (from: number, to: number, random: Random) =>
  Math.round((from + random() * (to - from)) * 10) / 10;
const mixed = <V>(all: readonly V[], random: Random): V[] => {
  const left = [...all];
  return all.map(() => left.splice(Math.floor(random() * left.length), 1)[0] as V);
};

/**
 * Which heads come down and in which order. In the first round it is three of them, each once. In the second one it is the
 * three others, and one of these comes again after each of the two.
 */
function ordersOf(random: Random): [number[], number[]] {
  const heads = mixed(
    Array.from({ length: HEADS }, (_, i) => i),
    random,
  );
  const [often, one, other] = heads.slice(3) as [number, number, number];
  const all = [often, one, often, other];
  // It may begin anywhere in it.
  return [heads.slice(0, 3), random() < 0.5 ? all : [...all.slice(1), often]];
}
/** A fish flies nearly as long as a head is down, so that whoever waits for the head is late. */
const fed = (order: number[], random: Random): Pick<Feed, "order" | "beat" | "flight"> => {
  const beat = time(1.7, 2, random);
  return { order, beat, flight: Math.round((beat - 0.2) * 10) / 10 };
};

type Water = Pick<Cross, "beats" | "crossing">;
const beats = (...all: readonly (readonly [Beat["does"], number])[]): Beat[] =>
  all.map(([does, long]) => ({ does, long }));
/** One quiet time, and our way fits into it. */
const first = (random: Random): Water => ({
  beats: beats(
    ["swallows", time(4.5, 5.5, random)],
    ["rests", time(3, 4.5, random)],
    ["blows", time(2.5, 4, random)],
  ),
  crossing: time(3.7, 4.3, random),
});
/** A longer way, and only both quiet times together are long enough for it. She swallows for a shorter time than before. */
const longer = (random: Random): Water => ({
  beats: beats(
    ["swallows", time(3.5, 4.2, random)],
    ["rests", time(2, 4.5, random)],
    ["blows", time(2, 4.5, random)],
  ),
  crossing: time(5, 5.8, random),
});
/** She swallows twice, and one of the two quiet times is too short for the way. Which one it is nobody knows before. */
const twice = (random: Random): Water => {
  const crossing = time(4.2, 4.8, random);
  const [does, then] = mixed(["rests", "blows"] as const, random);
  const short = [[does ?? "rests", time(2, crossing - 1, random)]] as const;
  const long = time(1.5, 2.8, random);
  const wide = [
    [then ?? "blows", long],
    [does ?? "rests", time(crossing + 0.9 - long, crossing + 1.8 - long, random)],
  ] as const;
  const [a, b] = random() < 0.5 ? [short, wide] : [wide, short];
  return {
    beats: beats(["swallows", time(2.4, 3.2, random)], ...a, ["swallows", time(2.2, 3, random)], ...b),
    crossing,
  };
};
const waters = [first, longer, twice] as const;

/** So much longer than our way a quiet time is at least, in seconds: one sees on the clock that it fits. */
const ROOM = 0.9;
/** How long each time is in which she doesn't swallow. */
export const gapsOf = (all: readonly Beat[]): number[] =>
  all
    .reduce<number[]>((gaps, b) => {
      if (b.does === "swallows") gaps.push(0);
      else gaps[gaps.length - 1] = (gaps.at(-1) ?? 0) + b.long;
      return gaps;
    }, [])
    .map((n) => Math.round(n * 10) / 10);
/** In exactly one of the quiet times there is room, and only together with what comes right after it. */
function holds(kind: number, { beats: all, crossing }: Water, before?: Water): boolean {
  const fits = gapsOf(all).filter((g) => g > crossing);
  if (fits.length !== 1 || (fits[0] ?? 0) < crossing + ROOM) return false;
  if (kind === 1)
    return (
      all.every((b) => b.long < crossing) &&
      // So it is told at the clock: she swallows for a shorter time, and it all takes less.
      !!before &&
      wholeOf(all) < wholeOf(before.beats) &&
      crossing > before.crossing
    );
  return true;
}

/** What is made up in a round. Everything that is said there stays as it is written. */
export type Made = ReturnType<typeof fed> | Water;
/** The order of some heads in one word. From another head on it is still the same riddle. */
export const named = (order: readonly number[]) => {
  const at = order.indexOf(Math.min(...order));
  return [...order.slice(at), ...order.slice(0, at)].join("");
};

/** Numbers for all the rounds, one after the other: other heads than lately, and other times. */
export function makes(rounds: readonly Round[], lately: Lately, random: Random): Made[] {
  const some = Array.from({ length: 12 }, () => ordersOf(random));
  const orders = lately.other(some, ([one]) => named(one), random);
  lately.add(named(orders[0]));
  let [feeds, crosses] = [0, 0];
  let before: Water | undefined;
  return rounds.map((r): Made => {
    if (r.kind === "feed") return fed(orders[feeds++ % 2] as number[], random);
    const kind = crosses++ % waters.length;
    const make = waters[kind] as (random: Random) => Water;
    let water = make(random);
    for (let i = 0; i < 300 && !holds(kind, water, before); i++) water = make(random);
    // As it is written, if chance never brought one.
    if (!holds(kind, water, before)) water = { beats: r.beats, crossing: r.crossing };
    before = water;
    return water;
  });
}

/** The rounds with what was made up for them, or null when it doesn't belong to them or can't be played. */
export function joined(rounds: readonly Round[], made: unknown): Round[] | null {
  if (!Array.isArray(made) || made.length !== rounds.length) return null;
  const all = rounds.map((r, i) => round.safeParse({ ...r, ...(made[i] as object) }));
  return all.every((r) => r.success) ? all.map((r) => r.data as Round) : null;
}
