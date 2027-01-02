import type { Chance } from "./made";
import type { Idea, Round } from "./round";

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
/** So many metres of the ruler are seen: as much as one needs for what is set, and never more because of the answer. */
export const seenOf = (t: Trip) => {
  const least = { moon: 7, pluto: 5, mars: 4, mercury: 4 }[t.world as string] ?? 3;
  // All the metres are still seen while they are shared.
  const high = t.step === "share" ? PULLS[t.world][1] : aimOf(t);
  return Math.min(16, Math.max(least, Math.ceil(high) + 1));
};

/**
 * How one works it out. First one guesses: higher than on the earth, or lower? Then the sum is built out of metres, as if
 * only one part of the pull were there (`one`), and shared by as many parts as there really are (`share`). Whoever does it
 * well sets the mark `alone`.
 */
export type Step = "guess" | "one" | "share" | "alone";
/** The first guess: it goes higher than a metre, or not so high. */
export type Side = "more" | "less";
export interface Trip {
  world: WorldId;
  /** What one worked out alone, in parts of a metre. */
  mark: number;
  step: Step;
  /** How many metres stand there, or by how many they are shared. */
  n: number;
  /** What one guessed, and it wasn't so. */
  guessed?: Side;
  /** What one answered before the jump, and it wasn't so. */
  off?: boolean;
  /** One has jumped, and now sets right what wasn't so. */
  came?: boolean;
}
/** The mark begins somewhere else each time, close to a metre, and never where it belongs. */
export function land(world: WorldId, chance: Chance, step: Step = "guess"): Trip {
  const parts = partsOf(world);
  const all = (parts === 1 ? [1, 2, 3] : [parts - 1, parts, parts + 1]).filter((m) => m !== reaches(world));
  return {
    world,
    step,
    n: 1,
    mark: all[Math.min(all.length - 1, Math.floor(chance() * all.length))] as number,
  };
}
/** One counts metres or parts now, and doesn't set the mark. */
export const counts = ({ step }: Trip) => step === "one" || step === "share";
/** The button means the jump, because there is nothing more to work out before it. */
export const leaves = ({ step, world }: Trip) =>
  step === "alone" || step === "share" || (step === "one" && PULLS[world][0] === 1);
/** What is set now, and what it should be. */
const setOf = (t: Trip) => (counts(t) ? t.n : t.mark);
const goalOf = ({ world, step }: Trip) => PULLS[world][step === "share" ? 0 : 1];
/** It is where one comes to. */
export const marked = (t: Trip) => t.step !== "guess" && setOf(t) === goalOf(t);
/** On which side of a metre it is. */
export const reachOf = (world: WorldId): Side => (PULLS[world][0] < PULLS[world][1] ? "more" : "less");
/** So high what one set says that one comes, as one amount over another. */
const saysOf = ({ world, step, n, mark }: Trip): readonly [over: number, under: number] =>
  step === "one" ? [n, 1] : step === "share" ? [PULLS[world][1], n] : [mark, partsOf(world)];
export const aimOf = (t: Trip) => saysOf(t)[0] / saysOf(t)[1];
/** More or less of it. Whoever sets it right after the jump stops where it is so. */
export function turned(t: Trip, by: number): Trip {
  const was = setOf(t);
  const most = counts(t) ? (t.step === "one" ? 16 : 12) : highest(t.world);
  let now = Math.min(most, Math.max(1, was + by));
  const goal = goalOf(t);
  if (t.came && (now - goal) * (was - goal) < 0) now = goal;
  if (now === was) return t;
  return { ...t, off: false, ...(counts(t) ? { n: now } : { mark: now }) };
}
/** The next step, before one jumps. */
export const further = ({ world, mark, step }: Trip): Trip => ({
  world,
  mark,
  step: step === "guess" ? "one" : "share",
  n: 1,
});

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
  /** `set`: what one sets now. */
  tone?: "pull" | "came" | "set";
}
const begins = (pull: string): Piece[] => [{ text: "1", under: "מטר" }, { text: ":" }, { text: pull, under: "הכבידה", tone: "pull" }]; // biome-ignore format: in a line
const then = (...all: Piece[]): Piece[] => [{ text: "=" }, ...all];
/** More than one is first written as one fraction. */
const whole = ([over, under]: readonly [over: number, under: number]) =>
  over > under ? [then({ text: "1" }, { text: ":" }, { text: `${over}/${under}`, tone: "pull" })] : [];
/** Every whole was cut into so many, so what stands on both sides has grown alike. */
const both = (n: number, under: number): Piece => ({ text: `${n}`, under: `פי ${under}` });
/** 1 : 3/8 = 8 : 3 = 2 2/3. First what one begins with, and then each step: as if only one part were there, and then all of them. */
export function sumOf(pull: readonly [over: number, under: number]): Piece[][] {
  const [over, under] = pull;
  const begin = begins(written(over, under));
  const came = then({ text: written(under, over), under: "מטר", tone: "came" });
  if (over === 1) return [begin, then({ text: "1" }, { text: "×" }, { text: `${under}` }), came];
  return [begin, ...whole(pull), then(both(under, under), { text: ":" }, both(over, under)), came];
}
/** As much of it as is there before the jump, with what one sets now. */
export function buildsOf({ world, step, n, mark }: Trip): Piece[][] {
  const [over, under] = PULLS[world];
  const set = (text: string): Piece => ({ text, tone: "set" });
  if (step === "guess") return [];
  if (step === "alone") return [begins(written(over, under)), then(set(written(mark, over)))];
  // For one part of the pull, and for the moon that is all of it.
  if (step === "one") return [begins(`1/${under}`), then({ text: "1" }, { text: "×" }, set(`${n}`))];
  return [
    begins(written(over, under)),
    then(both(under, under), { text: ":" }, { ...both(n, under), tone: "set" }),
  ];
}

/** What one reads there: before the jump, and once one is down again. In all of it {in} is the world, and so on. */
export function toldOf(round: Round, trip: Trip, jumped: boolean): { title: string; more: string } {
  const { world, step, off, came } = trip;
  const { ends, builds } = round;
  const said = ({ title, more }: { title: string; more: string }) => ({
    title: fill(title, trip),
    more: fill(more, trip),
  });
  if (!ends || !builds) return said(round);
  const way = PULLS[world][0] > PULLS[world][1] ? "strong" : "weak";
  if (jumped) {
    const title = !marked(trip) ? "" : came ? ends.mended : step === "alone" ? ends.right : ends.built;
    if (title) return said({ title, more: kindOf(round, world).why ?? round.why });
  }
  if (jumped || came)
    return said({
      title:
        builds.came[step === "alone" ? "mark" : "tower"][aimOf(trip) < heightOf(world) ? "over" : "under"],
      more: builds.mend,
    });
  if (step === "guess") return said({ title: off ? builds.way : (round.asks ?? round.title), more: builds[off ? "ways" : "guess"][way] }); // biome-ignore format: in a line
  if (step === "alone") return said({ title: round.asks ?? round.title, more: kindOf(round, world).more ?? round.turns ?? round.more }); // biome-ignore format: in a line
  if (step === "share") return said(builds.share);
  if (off) return said({ ...builds.one[way], more: builds.count });
  return said(PULLS[world][0] === 1 ? builds.only : builds.one[way]);
}
/** What is said during the jump: what it is for, and nothing that hides who jumps. */
export const testedOf = ({ builds, title }: Round, { step }: Trip) => ({
  title: builds?.test[step === "alone" ? "mark" : "tower"] ?? title,
  more: "",
});
/** A hint for the step that one is at. It says how to think of it, and never what comes out. */
export function hintOf(round: Round, trip: Trip): string | undefined {
  const { builds, hint } = round;
  const { world, step } = trip;
  const text = step === "guess" || step === "share" ? builds?.hints[step] : step === "one" ? builds?.hints.one : kindOf(round, world).hint; // biome-ignore format: in a line
  return (text ?? hint) && fill(text ?? hint ?? "", trip);
}
/** The points that help at each step. First one looks around and asks what pulls here, and then only what one works it out with. */
export const HELPS: Readonly<Record<Step, readonly Idea[]>> = {
  guess: ["tug", "arrows", "soil", "flip"],
  one: ["metre", "share"],
  share: ["flip", "share"],
  alone: ["soil", "flip", "share"],
};
/** What is said otherwise about this world. */
export const kindOf = (round: Round, world: WorldId) => round.kinds?.[world] ?? {};
/** Written in as it came out. */
export function fill(text: string, trip: Trip): string {
  const { world } = trip;
  const [over, under] = PULLS[world];
  const came = reaches(world);
  const [says, of] = saysOf(trip);
  // How far what one set is from it, in parts that fit both.
  const gap = came * of - says * over;
  const words: Record<string, string> = {
    top: `${over}/${under}`,
    in: `ב${NAMES[world]}`,
    pull: written(over, under),
    over: `${over}`,
    under: `${under}`,
    came: metres(came, over),
    gap: metres(Math.abs(gap), over * of),
  };
  return text.replace(/\{(\w+)\}/g, (was, key: string) => words[key] ?? was);
}
export const NAMES: Record<WorldId, string> = {
  ...{ moon: "ירח", pluto: "פלוטו", mars: "מאדים", mercury: "כוכב חמה" },
  ...{ jupiter: "צדק", venus: "נוגה", uranus: "אורנוס", neptune: "נפטון" },
};
