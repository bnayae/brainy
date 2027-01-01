import type { Country } from "../earth";
import { kmOf } from "../size";
import { type Fit, timesIn } from "./fit";

/** The countries that one is set against: some that a child may have heard of, from every part of the world, large and small. */
export const KNOWN = [
  ...["IL", "US", "RU", "BR", "JP", "EG", "TZ", "PE", "IS", "GR", "NO", "NL"],
  ...["CA", "CN", "AU", "MX", "MG", "MN", "NZ", "IT", "TR", "AR", "ZA", "DE"],
];
/** So many stand on the ground to choose from. */
export const MANY = 3;
/** More than any country goes into another. */
const MOST = 999;
export const WITH = "with:";

export type Phase = "choose" | "guess" | "fill" | "told";
/** Two countries, and how often the small one goes into the large one. */
export interface Pair extends Omit<Fit, "cells"> {
  small: Country;
  large: Country;
}
export interface Told {
  name: string;
  text: string;
  /** It went right, or it is what came out. */
  right?: true;
}

/** So little more, and one says that they are of the same size. */
const SAME = 0.08;
const SAMES = "כמעט אותו גודל";
const often = (n: number) => (n === 1 ? "פעם אחת" : n === 2 ? "פעמיים" : `${n} פעמים`);
/** How often one goes into the other, in words. One says how much is left over, and no number after a point: the shapes of the map aren't so exact. */
export function inWords({ times, over }: Pick<Pair, "times" | "over">): string {
  if (times >= 10) return `בערך ${often(times)}`;
  if (over < 0.12) return `כמעט בדיוק ${often(times)}`;
  if (over < 0.4) return `${often(times)}, ועוד קצת`;
  if (over < 0.6) return times === 1 ? "פעם וחצי" : times === 2 ? "פעמיים וחצי" : `${times} פעמים וחצי`;
  if (over < 0.88) return `${often(times)}, ועוד יותר מחצי`;
  return `כמעט ${often(times + 1)}`;
}
/** Tens and hundreds, as one sees them. */
function parts(times: number): string {
  const [h, t, o] = [Math.floor(times / 100), Math.floor((times % 100) / 10), times % 10];
  const many = (n: number, one: string, all: string) => (n === 1 ? one : `${n} ${all}`);
  const all = [
    ...(h ? [many(h, "מאה אחת", "מאות")] : []),
    ...(t ? [many(t, "עשר", "עשרות")] : []),
    ...(o ? [`${o}`] : []),
  ];
  return all.length > 1 ? `${all[0]} ועוד ${all.slice(1).join(" ועוד ")}` : (all[0] ?? "");
}
/** What came out is never a mistake: a guess is close, or it is more or less than one thought. */
function after(guess: number, { times, over }: Pair): string {
  const ratio = times + over;
  if (guess === times || guess === Math.round(ratio)) return `ניחשת ${guess}, וזה בדיוק מה שיצא!`;
  const by = guess / ratio;
  if (by > 0.6 && by < 1.5) return `ניחשת ${guess}, ממש בכיוון.`;
  return by < 1 ? `ניחשת ${guess}, ונכנס עוד הרבה.` : `ניחשת ${guess}, ויצא פחות.`;
}

/** One country against others: one chooses another, guesses how often one of them goes into the other, and sees it. */
export class Guess {
  phase: Phase = "choose";
  /** What stands there to choose from. */
  choices: Country[] = [];
  pair: Pair | null = null;
  amount = 1;
  /** One of them was shown as a hint. */
  hinted = false;
  readonly #me: Country;
  readonly #all: Country[];
  readonly #random: () => number;
  #left: Country[] = [];

  constructor(me: Country, earth: readonly Country[], random = Math.random) {
    this.#me = me;
    this.#all = KNOWN.flatMap((id) => earth.find((c) => c.id === id && c !== me) ?? []);
    this.#random = random;
    this.#deal();
  }
  /** Three others. Everyone comes once before anyone comes again, and Israel, which most of them know, is in the first ones. */
  #deal() {
    const first = !this.#left.length && !this.choices.length;
    const picked: Country[] = [];
    while (picked.length < MANY) {
      if (!this.#left.length) this.#left = this.#all.filter((c) => !picked.includes(c));
      const home = first && !picked.length && this.#left.find((c) => c.id === "IL");
      const next = home || (this.#left[Math.floor(this.#random() * this.#left.length)] as Country);
      this.#left = this.#left.filter((c) => c !== next);
      picked.push(next);
    }
    this.choices = picked.sort((a, b) => a.name.localeCompare(b.name, "he"));
  }
  /** False when that one isn't there to choose. */
  choose(id: string): boolean {
    const other = this.choices.find((c) => WITH + c.id === id);
    if (!other || (this.phase !== "choose" && this.phase !== "told")) return false;
    const [small, large] = [this.#me, other].sort((a, b) => kmOf(a) - kmOf(b)) as [Country, Country];
    this.pair = { small, large, ...timesIn(kmOf(small), kmOf(large)) };
    this.phase = "guess";
    this.amount = 1;
    this.hinted = false;
    this.choices = [];
    return true;
  }
  /** More, or less. It answers how much really changed. */
  turn(by: number): number {
    if (this.phase !== "guess") return 0;
    const was = this.amount;
    this.amount = Math.min(MOST, Math.max(1, was + by));
    return this.amount - was;
  }
  /** One said how many, and now one sees it. */
  done() {
    if (this.phase === "guess") this.phase = "fill";
  }
  /** All of them are in. */
  filled() {
    if (this.phase !== "fill") return;
    this.phase = "told";
    this.#deal();
  }
  /** One went away from it. Next time there are others to choose. */
  leave() {
    this.pair = null;
    this.phase = "choose";
    this.#deal();
  }
  get says(): Told {
    const { pair } = this;
    if (!pair || this.phase === "choose")
      return { name: `כמה גדולה ${this.#me.name}?`, text: "בוחרים ארץ, ורואים מי נכנסת במי." };
    const { small, large, times } = pair;
    if (this.phase === "guess")
      return {
        name: `כמה פעמים ${small.name} נכנסת ב${large.name}?`,
        text: this.hinted ? "אחת כבר בפנים. כמה ייכנסו בסך הכול?" : "",
      };
    if (this.phase === "fill")
      return times < 100
        ? { name: "כל עותק תופס בדיוק אותו שטח", text: "הוא משנה צורה, ולא גודל." }
        : { name: `כל חלק הוא 10 פעמים ${small.name}`, text: "היא כל כך קטנה כאן, שסופרים בעשרות." };
    const more = times >= 10 ? `${parts(times)}. ` : "";
    const name = times === 1 && pair.over < SAME ? SAMES : `${small.name} נכנסת ${inWords(pair)}`;
    return { name, text: more + after(this.amount, pair), right: true };
  }
}
