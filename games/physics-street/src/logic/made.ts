import type { Load } from "./cart";
import { type Id, onRails, type Round } from "./round";

/**
 * The rounds of the cart are made up on the spot, so that whoever comes again meets other ones: where the mouth points, how
 * big the balloon is, how many stones there are, what came first, and the order. The question, the answers and the
 * explanation follow from it.
 */
export interface Ride {
  /** Where the mouth points, and the air goes. */
  mouth: "right" | "left";
  /** The one that is known already, and the one that goes now. */
  before: Load | null;
  now: Load;
}
export type Chance = () => number;

const MOST = 6;
/** One of these, all equally likely. */
const one = <T>(chance: Chance, all: readonly T[]): T =>
  all[Math.min(all.length - 1, Math.floor(chance() * all.length))] as T;

function drawn(id: Id, chance: Chance): Ride {
  const mouth = one(chance, ["right", "left"] as const);
  const big = one(chance, [true, false]);
  const swaps = one(chance, [true, false]);
  const pair = (a: Load, b: Load) => (swaps ? { before: b, now: a } : { before: a, now: b });
  if (id === "wall")
    // The wall always stands to the right. To the left it would be under the points of the side.
    return { mouth: "right", ...pair({ stones: 0, big, wall: false }, { stones: 0, big, wall: true }) };
  if (id === "stones") {
    const few = one(chance, [0, 0, 2, 3]);
    const many = few ? MOST : one(chance, [3, 4, 5, 6]);
    return { mouth, ...pair({ stones: few, big: true, wall: false }, { stones: many, big: true, wall: false }) }; // biome-ignore format: in a line
  }
  if (id === "size")
    return { mouth, ...pair({ stones: 0, big: false, wall: false }, { stones: 0, big: true, wall: false }) };
  return { mouth, before: null, now: { stones: 0, big, wall: false } };
}
/** Another ride than the last one of this round. */
export function ride(id: Id, chance: Chance, last?: Ride): Ride {
  let it = drawn(id, chance);
  for (let i = 0; i < 9 && JSON.stringify(it) === JSON.stringify(last); i++) it = drawn(id, chance);
  return it;
}

/** Which of the ways to say it fits. */
const kindOf = (id: Id, { before, now }: Ride) => {
  if (id === "wall") return now.wall ? "walled" : "open";
  if (id === "size") return now.big ? "big" : "small";
  if (id !== "stones") return "";
  return before?.stones && now.stones ? "two" : now.stones ? "full" : "empty";
};
/** The round as it came out. */
export function told(round: Round, it: Ride): Round {
  const both = [it.before?.stones ?? 0, it.now.stones];
  const words: Record<string, string | number> = {
    mouth: it.mouth === "right" ? "ימינה" : "שמאלה",
    few: Math.min(...both),
    many: Math.max(...both),
    was: both[0] as number,
    now: it.now.stones,
  };
  const kind = round.kinds?.[kindOf(round.id, it)];
  const all: Round = {
    ...round,
    more: kind?.more ?? round.more,
    done: kind?.done ?? round.done,
    why: kind?.why ?? round.why,
    tells: { ...round.tells, ...kind?.tells },
    choices: round.choices.map((c) => ({ ...c, word: kind?.words?.[c.act] ?? c.word })),
    kinds: undefined,
  };
  return JSON.parse(JSON.stringify(all), (_, v) =>
    typeof v === "string" ? v.replace(/\{(\w+)\}/g, (was, key: string) => String(words[key] ?? was)) : v,
  ) as Round;
}

/**
 * All of the rounds in their order, and at the cart three of them: first where it goes, and then the wall, and either the
 * stones or the size of the balloon. Which comes first is different each time. `with_`: this one has to be there.
 */
export function ordered(rounds: readonly Round[], chance: Chance, with_?: string): Round[] {
  const others = onRails.filter((id) => id !== "puff" && id !== "wall" && rounds.some((r) => r.id === id));
  const other = others.find((id) => id === with_) ?? one(chance, others);
  const then = one(chance, [true, false]) ? ["wall", other] : [other, "wall"];
  return rounds.flatMap((r) => {
    if (!onRails.includes(r.id)) return [r];
    return r.id === "puff" ? [r, ...then.flatMap((id) => rounds.find((q) => q.id === id) ?? [])] : [];
  });
}
