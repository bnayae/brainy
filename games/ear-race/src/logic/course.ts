import { alike } from "@brainy/game-sdk";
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

/** So many pairs are in one round, out of all there are. */
export const ROUND = 4;

export interface CourseOptions {
  random?: () => number;
  /** So many pairs at most. */
  pairs?: number;
  /** The pairs of the round before. The others come first. */
  before?: readonly string[];
  /** Whether that voice can say this pair clearly. */
  can?(who: number, pair: string): boolean;
}
/** One step of an example: another pair, and which of its words is heard now. At the last one it is told what differs. */
export interface ExampleStep {
  pair: Pair;
  /** In the order in which they hang, left and right. */
  words: readonly [string, string];
  says: 0 | 1 | null;
}

/**
 * Which word comes next, on which side, and in whose voice. All of it is drawn anew for every round: the pairs, their
 * order, the words, the sides and the voices. It knows nothing of how a race looks.
 */
export class Course {
  readonly #all: readonly Pair[];
  readonly #pairs: readonly Pair[];
  readonly #can: (who: number, pair: string) => boolean;
  #examples = 0;
  readonly #voices: number;
  readonly #random: () => number;
  #at = 0;
  /** Right turns with this pair, and whether both were heard already. */
  #right = 0;
  #met = false;
  #last: Fork | null = null;
  #missed = false;
  /** One stopped and heard both words before this turn, and whether the pair got one more turn for it already. */
  #looked = false;
  #more = false;
  #count = 0;
  #sides: number[] = [];
  #said: number[] = [];

  constructor(all: readonly Pair[], voices: number, options: CourseOptions = {}) {
    const { random = Math.random, pairs = ROUND, before = [], can = () => true } = options;
    this.#all = all;
    this.#voices = voices;
    this.#random = random;
    this.#can = can;
    const voiced = Array.from({ length: voices }, (_, i) => i);
    const mixed = this.#mixed(all.filter((p) => voiced.some((who) => can(who, p.id))));
    const old = (p: Pair) => Number(before.includes(p.id));
    const fresh = mixed.sort((a, b) => old(a) - old(b));
    // Words that are things one can see are more fun, so there are always some of them.
    const letters = fresh.filter((p) => !p.things).slice(0, Math.floor(pairs / 2));
    const things = fresh.filter((p) => p.things).slice(0, pairs - letters.length);
    this.#pairs = this.#mixed([...things, ...letters]);
    if (!this.#pairs.length) throw new Error("No pairs");
  }
  #mixed<A>(list: readonly A[]): A[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.#random() * (i + 1));
      [out[i], out[j]] = [out[j] as A, out[i] as A];
    }
    return out;
  }
  /** The pairs of this round, in their order. */
  get pairs(): readonly Pair[] {
    return this.#pairs;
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
  /** The same word may stand in two pairs, and another sound decides in each. */
  wordOf(word: string, pair: string): Word | undefined {
    return this.pairOf(pair)?.words.find((w) => w.word === word);
  }
  pairOf(id: string): Pair | undefined {
    return this.#all.find((p) => p.id === id);
  }

  next(): Fork | null {
    const pair = this.#pairs[this.#at];
    if (!pair) {
      this.over = true;
      return null;
    }
    const shows = pair.things && this.#right < THINGS ? "things" : "sounds";
    const old = this.#last;
    // After a wrong turn the very same word comes again, in the same voice: one has just heard what it is.
    const again = this.#missed && old?.pair === pair.id;
    const word = again ? pair.words.findIndex((w) => w.word === old.words[old.says]) : this.#pick(this.#said);
    const side = this.#pick(this.#sides);
    const who = again ? old.who : this.#voice(pair.id, old?.who);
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
  /** Both words of this turn were heard with their meanings, before one chose. It is asked for, and costs nothing. */
  compared() {
    this.#looked = true;
  }
  picked(right: boolean) {
    const looked = this.#looked;
    this.#looked = false;
    this.#missed = !right;
    if (!right) {
      // One more by the things, and the sound by itself waits.
      this.#right = Math.min(this.#right, THINGS - 1);
      return;
    }
    if (this.#right === THINGS && looked && !this.#more) {
      // It counts as right, and the pair comes once more at once: this time the ear finds it alone.
      this.#more = true;
      return;
    }
    if (++this.#right <= THINGS) return;
    this.#at++;
    this.#right = 0;
    this.#more = false;
    this.#met = false;
    this.#said = [];
  }
  /** One of two, and not always the same one. */
  #pick(before: readonly number[]): 0 | 1 {
    const last = before.slice(-ROW);
    if (last.length === ROW && last.every((v) => v === last[0])) return last[0] ? 0 : 1;
    return this.#random() < 0.5 ? 0 : 1;
  }
  /** Whoever can say this pair. At first always the same one, and after that always another. */
  #voice(pair: string, last?: number): number {
    const all = Array.from({ length: this.#voices }, (_, i) => i).filter((i) => this.#can(i, pair));
    if (last !== undefined && this.#count < SAME && all.includes(last)) return last;
    const others = all.filter((i) => i !== last);
    return others[Math.floor(this.#random() * others.length)] ?? last ?? 0;
  }
  /**
   * Another pair to look at, from both of its words to what differs: how to hear it is learned on that one, and the
   * question waits as it is.
   */
  example(): ExampleStep[] {
    const fork = this.#last;
    const own = fork && this.pairOf(fork.pair);
    if (!own) return [];
    const said = (p: Pair) => p.words.map((w) => w.word);
    const other = alike(
      this.#mixed(this.#all.filter((p) => p === own || (p.things && this.#can(fork.who, p.id)))),
      own,
      // The word one has to choose by is never in it.
      { kind: () => "pair", tells: said, answer: () => fork.words[fork.says], size: () => 0 },
      this.#examples++,
    );
    if (!other) return [];
    const [a, b] = said(other) as [string, string];
    const words: readonly [string, string] = this.#random() < 0.5 ? [a, b] : [b, a];
    return ([0, 1, null] as const).map((says) => ({ pair: other, words, says }));
  }
}
