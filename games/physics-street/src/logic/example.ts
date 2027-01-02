import { type Piece, PULLS, sumOf, type WorldId, written } from "./leap";
import type { Chance } from "./made";

/** One page of the example: what it says, and what is drawn over it. */
export interface Page {
  say: string;
  /** How many parts the pull of the earth has, and how many are there. */
  shares?: readonly [over: number, under: number];
  sum?: Piece[][];
}
type Kind = "one" | "less" | "more";
/** The words of the example, which are in the packs. `{name}` and the others are numbers and a name that are made up. */
export interface Telling {
  title: string;
  names: string[];
  begin: Record<Kind, string>;
  parts: Record<Kind, string>;
  height: Record<Kind, string>;
  sum: string;
  end: string;
}
type Pull = readonly [over: number, under: number];
/** What is made up is as hard as what one is asked, and never the same. */
const made = {
  one: [[1, 2], [1, 3], [1, 4], [1, 5]],
  less: [[2, 3], [3, 4], [3, 5], [4, 5]],
  more: [[3, 2], [4, 3], [5, 4], [5, 3]],
} as const; // biome-ignore format: in a table

/** All of the way to an answer, in a world that there isn't, so that the one that is asked about stays open. */
export function example(
  texts: Telling,
  world: WorldId | undefined,
  chance: Chance,
): { title: string; pages: Page[] } {
  const pick = <V>(from: readonly V[]) => from[Math.min(from.length - 1, Math.floor(chance() * from.length))] as V; // biome-ignore format: in a line
  const [a, b] = PULLS[world ?? "moon"];
  const kind: Kind = a === 1 ? "one" : a < b ? "less" : "more";
  const shares: Pull = pick<Pull>(made[kind]);
  const [over, under] = shares;
  const words: Record<string, string> = { name: pick(texts.names), pull: written(over, under), top: `${over}/${under}`, over: `${over}`, under: `${under}` }; // biome-ignore format: in a line
  const say = (text: string) => text.replace(/\{(\w+)\}/g, (was, key: string) => words[key] ?? was);
  return {
    title: texts.title,
    pages: [
      { say: say(texts.begin[kind]), shares: [under, under] },
      { say: say(texts.parts[kind]), shares },
      { say: say(texts.height[kind]), shares },
      { say: texts.sum, sum: sumOf(shares) },
      { say: texts.end },
    ],
  };
}
