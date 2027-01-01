import type { Pair, Word } from "./pair";

/** One place where the way splits. */
export interface Fork {
  pair: string;
  /** What is on the left and on the right, and which of them is said. */
  words: readonly [string, string];
  says: 0 | 1;
  /** Whose voice: its place in the list of those who call. */
  who: number;
  /** What one goes by: the things, or only the letters of the sound that decides. */
  shows: "things" | "sounds";
  letters: readonly [string, string];
  /** The pair is new, so first both are heard. */
  meets: boolean;
}
/** So many right turns by the things, and then one by the sound itself: so one shows what made the difference. */
const THINGS = 2;
/** At first always the same voice: for children many voices at once didn't help more than one. */
const SAME = 2;
/** So often the same side may come in a row, and the same word. */
const ROW = 2;

/** Which word comes next, on which side, and in whose voice. It knows nothing of how a race looks. */
export class Course {
  readonly #pairs: readonly Pair[];
  readonly #voices: number;
  readonly #random: () => number;
  #at = 0;
  /** Right turns with this pair, and whether both were heard already. */
  #right = 0;
  #met = false;
  #last: Fork | null = null;
  #missed = false;
  #count = 0;
  #sides: number[] = [];
  #said: number[] = [];

  constructor(pairs: readonly Pair[], voices: number, random: () => number = Math.random) {
    if (!pairs.length) throw new Error("No pairs");
    this.#pairs = pairs;
    this.#voices = voices;
    this.#random = random;
  }
  /** How many pairs are behind, out of all of them. */
  get done() {
    return this.#at;
  }
  get of() {
    return this.#pairs.length;
  }
  /** It was asked for another one, and there was none. */
  over = false;
  wordOf(word: string): Word | undefined {
    return this.#pairs.flatMap((p) => p.words).find((w) => w.word === word);
  }
  pairOf(id: string): Pair | undefined {
    return this.#pairs.find((p) => p.id === id);
  }

  next(): Fork | null {
    const pair = this.#pairs[this.#at];
    if (!pair) {
      this.over = true;
      return null;
    }
    const shows = this.#right < THINGS ? "things" : "sounds";
    const old = this.#last;
    // After a wrong turn the very same word comes again, in the same voice: one has just heard what it is.
    const again = this.#missed && old?.pair === pair.id;
    const word = again ? pair.words.findIndex((w) => w.word === old.words[old.says]) : this.#pick(this.#said);
    const side = this.#pick(this.#sides);
    const who = again || !old ? (old?.who ?? 0) : this.#voice(old.who);
    const [a, b] = pair.words;
    const first = side === word ? a : b;
    const second = first === a ? b : a;
    const fork: Fork = {
      pair: pair.id,
      words: [first.word, second.word],
      says: first === pair.words[word] ? 0 : 1,
      who,
      shows,
      letters: [first.parts[1], second.parts[1]],
      meets: !this.#met,
    };
    this.#met = true;
    this.#count++;
    this.#said.push(word);
    this.#sides.push(fork.says);
    this.#last = fork;
    return fork;
  }
  picked(right: boolean) {
    this.#missed = !right;
    if (!right) {
      // One more by the things, and the sound by itself waits.
      this.#right = Math.min(this.#right, THINGS - 1);
      return;
    }
    if (++this.#right <= THINGS) return;
    this.#at++;
    this.#right = 0;
    this.#met = false;
    this.#said = [];
  }
  /** One of two, and not always the same one. */
  #pick(before: readonly number[]): 0 | 1 {
    const last = before.slice(-ROW);
    if (last.length === ROW && last.every((v) => v === last[0])) return last[0] ? 0 : 1;
    return this.#random() < 0.5 ? 0 : 1;
  }
  #voice(last: number): number {
    if (this.#count < SAME || this.#voices < 2) return last;
    const other = Math.floor(this.#random() * (this.#voices - 1));
    return other >= last ? other + 1 : other;
  }
}
