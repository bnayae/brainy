import type { Chance } from "./made";
import type { Round } from "./round";

/** The worlds that one jumps in. */
export const worlds = ["moon", "pluto", "mars", "mercury", "jupiter", "venus", "uranus", "neptune"] as const;
export type WorldId = (typeof worlds)[number];

/** How strong the pull of each is next to the one of the earth, as a plain fraction. NASA and JPL, rounded: specs/2027-01-02-0527-jump-ruler.md. */
export const PULLS: Record<WorldId, readonly [over: number, under: number]> = {
  ...{ moon: [1, 6], pluto: [1, 16], mars: [3, 8], mercury: [3, 8] },
  ...{ jupiter: [5, 2], venus: [9, 10], uranus: [8, 9], neptune: [9, 8] },
};
/** On the earth what falls gets faster by so many metres a second, every second. */
const EARTH = 9.81;
/** Into how many parts a metre is cut there, so that what comes out is a whole number of them. */
export const partsOf = (world: WorldId) => PULLS[world][0];
/** The same push lifts one a metre on the earth. Half of the pull is twice as high, so here it is 1 : the pull, in those parts. */
export const reaches = (world: WorldId) => PULLS[world][1];
/** In metres. */
export const heightOf = (world: WorldId) => reaches(world) / partsOf(world);
/** One is so long in the air there, in seconds, from the push until the feet are on the ground again. */
export const lastsOf = (world: WorldId) => {
  const [over, under] = PULLS[world];
  return 2 * Math.sqrt((2 * heightOf(world) * under) / (EARTH * over));
};
/** On Pluto it takes too long to wait for, so it is shown this much faster, and that is said. */
const SOON = 8;
export const fasterOf = (world: WorldId) => (lastsOf(world) > SOON ? 2 : 1);

/** An amount in `parts` of one, as one writes it: 2 2/3, 6 or 2/5. */
export function written(amount: number, parts: number): string {
  const [whole, rest] = [Math.floor(amount / parts), amount % parts];
  // None of the parts here ever gets simpler than it is, apart from what is a whole number.
  const by = divides(rest, parts);
  const over = rest ? `${rest / by}/${parts / by}` : "";
  return [whole || !rest ? `${whole}` : "", over].filter(Boolean).join(" ");
}
const divides = (a: number, b: number): number => (a ? divides(b % a, a) : b);
const metres = (amount: number, parts: number) =>
  amount === parts ? "מטר אחד" : `${written(amount, parts)} מטר`;

/** Where the mark may go, in those parts: as far as the ruler can be pulled out there. */
export const highest = (world: WorldId) => {
  const parts = partsOf(world);
  return parts === 1 ? 16 : parts === 3 ? 15 : parts * 3;
};
/** So many metres of the ruler are seen: as much as one needs for the mark, and never more because of the answer. */
export const seenOf = (world: WorldId, mark: number) => {
  const least = { moon: 7, pluto: 5, mars: 4, mercury: 4 }[world as string] ?? 3;
  return Math.min(16, Math.max(least, Math.ceil(mark / partsOf(world)) + 1));
};

/** One is there, and sets the mark to where one expects to come. */
export interface Trip {
  world: WorldId;
  /** In parts of a metre. */
  mark: number;
}
/** The mark begins somewhere else each time, close to a metre, and never where it belongs. */
export function land(world: WorldId, chance: Chance): Trip {
  const parts = partsOf(world);
  const all = (parts === 1 ? [1, 2, 3] : [parts - 1, parts, parts + 1]).filter((m) => m !== reaches(world));
  return { world, mark: all[Math.min(all.length - 1, Math.floor(chance() * all.length))] as number };
}

/** From what is easy to work out to what is hard. */
const LEVELS: readonly (readonly WorldId[])[] = [["moon", "pluto"], ["mars", "mercury"], ["jupiter"]];
/**
 * The three that one chooses from: one of each level, in any order, and none where one was already. Once one was at each
 * level all the others are there as well, and after the last of them all of them begin again.
 */
export function offered(been: readonly WorldId[], chance: Chance): WorldId[] {
  const pick = <V>(from: readonly V[]) => from[Math.min(from.length - 1, Math.floor(chance() * from.length))] as V; // biome-ignore format: in a line
  const fresh = (all: readonly WorldId[]) => all.filter((w) => !been.includes(w));
  const all = LEVELS.every((level) => level.some((w) => been.includes(w)));
  const three: WorldId[] = LEVELS.flatMap((level) => (fresh(level).length ? [pick(fresh(level))] : []));
  const add = (from: readonly WorldId[]) => {
    let left = from.filter((w) => !three.includes(w));
    while (three.length < 3 && left.length) {
      const one = pick(left);
      three.push(one);
      left = left.filter((w) => w !== one);
    }
  };
  if (all) add(fresh(worlds));
  add(fresh(LEVELS.flat()));
  add(fresh(worlds));
  add(worlds);
  const mixed: WorldId[] = [];
  while (three.length) mixed.push(...three.splice(Math.min(three.length - 1, Math.floor(chance() * three.length)), 1)); // biome-ignore format: in a line
  return mixed;
}

/** A piece of the sum, as it is written one after the other. */
export interface Piece {
  text: string;
  /** What it is, in small letters under it. */
  under?: string;
  tone?: "pull" | "came";
}
/** 1 : 1/6 = 1 × 6 = 6. First what one begins with, and then each step. */
export function sumOf([over, under]: readonly [over: number, under: number]): Piece[][] {
  const pull = { text: written(over, under), under: "הכבידה", tone: "pull" } as const;
  const came = { text: written(under, over), under: "מטר", tone: "came" } as const;
  const begin: Piece[] = [{ text: "1", under: "מטר" }, { text: ":" }, pull];
  const then = (...all: Piece[]) => [{ text: "=" }, ...all];
  if (over === 1) return [begin, then({ text: "1" }, { text: "×" }, { text: `${under}` }), then(came)];
  // More than one: first it is written as one fraction.
  if (over > under) return [begin, then({ text: "1" }, { text: ":" }, { text: `${over}/${under}`, tone: "pull" }), then(came)]; // biome-ignore format: in a line
  return [begin, then({ text: `${under}/${over}` }), then(came)];
}

const right = ({ world, mark }: Trip) => mark === reaches(world);

export { right as marked };
/** What one reads there: before the jump, and once one is down again. In all of it {in} is the world, and so on. */
export function toldOf(round: Round, trip: Trip, jumped: boolean): { title: string; more: string } {
  const { world, mark } = trip;
  const ends = round.ends;
  if (!jumped || !ends) return { title: fill(round.asks ?? round.title, trip), more: fill(kindOf(round, world).more ?? round.turns ?? round.more, trip) }; // biome-ignore format: in a line
  const off = Math.abs(mark - reaches(world));
  const near = off <= Math.max(1, Math.floor(reaches(world) / 4));
  return {
    title: fill(right(trip) ? ends.right : near ? ends.near : ends.far, trip),
    more: fill(kindOf(round, world).why ?? round.why, trip),
  };
}
/** What is said otherwise about this world. */
export const kindOf = (round: Round, world: WorldId) => round.kinds?.[world] ?? {};
/** Written in as it came out. */
export function fill(text: string, { world, mark }: Trip): string {
  const [over, under] = PULLS[world];
  const came = reaches(world);
  const words: Record<string, string> = {
    in: `ב${NAMES[world]}`,
    pull: written(over, under),
    over: `${over}`,
    under: `${under}`,
    came: metres(came, over),
    gap: metres(Math.abs(came - mark), over),
    side: came > mark ? "מעל הסימן" : "מתחת לסימן",
  };
  return text.replace(/\{(\w+)\}/g, (was, key: string) => words[key] ?? was);
}
export const NAMES: Record<WorldId, string> = {
  ...{ moon: "ירח", pluto: "פלוטו", mars: "מאדים", mercury: "כוכב חמה" },
  ...{ jupiter: "צדק", venus: "נוגה", uranus: "אורנוס", neptune: "נפטון" },
};
