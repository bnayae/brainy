import type { Word } from "./pack";

/** So many words are asked for until a round is over, and so many pictures lie before the stall. */
export const LONG = 6;
export const CHOICES = 3;
/** From here on a word is known: it was found at once so many times. */
const KNOWN = 2;

/** How often each word was found at once. It stays on the device. */
export class Known {
  readonly #key: string;
  readonly #all: Record<string, number> = {};
  constructor(language: string) {
    this.#key = `brainy.words.${language}`;
    try {
      const all: unknown = JSON.parse(localStorage.getItem(this.#key) ?? "{}");
      if (all && typeof all === "object")
        for (const [id, n] of Object.entries(all)) if (Number.isInteger(n) && n >= 0) this.#all[id] = n;
    } catch {
      // Without a place to keep it, everyone begins at the beginning.
    }
  }
  of(id: string) {
    return this.#all[id] ?? 0;
  }
  has(id: string) {
    return this.of(id) >= KNOWN;
  }
  /** A word that was missed begins again, so that it is asked for again soon. */
  tell(id: string, atOnce: boolean) {
    this.#all[id] = atOnce ? this.of(id) + 1 : 0;
    try {
      localStorage.setItem(this.#key, JSON.stringify(this.#all));
    } catch {
      // It holds until the street is left.
    }
  }
}

/** One thing that is asked for, and the pictures to choose from, from left to right. */
export interface Asked {
  word: Word;
  choices: readonly Word[];
}
/** Whether these two may lie beside each other when `asked` is meant. */
const apart = (asked: Word, other: Word, known: Known) =>
  !asked.never?.includes(other.id) &&
  (!asked.close?.includes(other.id) || (known.has(asked.id) && known.has(other.id)));

/**
 * A round at the stall: first the words that one knows least, and what was missed comes once more before the end. Nothing is
 * asked twice in a row.
 */
export class Round {
  readonly #words: readonly Word[];
  readonly #known: Known;
  readonly #random: () => number;
  #left: Word[];
  #now: Asked;
  #missed = new Set<string>();
  /** What was found, in the order in which it was. */
  readonly found: Word[] = [];

  constructor(words: readonly Word[], known: Known, random: () => number = Math.random) {
    this.#words = words;
    this.#known = known;
    this.#random = random;
    // Words of the same strength keep the order of the pack: the simplest first, and new ones one by one.
    const order = [...words].sort((a, b) => known.of(a.id) - known.of(b.id));
    const met = order.filter((w) => known.of(w.id));
    // Somebody who knows some of them already finds one of those between the new ones.
    const first = order.filter((w) => !known.of(w.id)).slice(0, met.length ? LONG - 2 : LONG);
    const fill = met.filter((w) => !first.includes(w)).slice(0, LONG - first.length);
    this.#left = first.flatMap((w, i) => (i % 2 && fill.length ? [w, fill.shift() as Word] : [w]));
    this.#left.push(...fill);
    this.#now = this.#ask(this.#left.shift() ?? (words[0] as Word));
  }
  get now(): Asked {
    return this.#now;
  }
  get missed(): readonly string[] {
    return [...this.#missed];
  }
  get over() {
    return this.found.at(-1) === this.#now.word && !this.#left.length;
  }
  /** Somebody chose this picture. True when it is the one that was asked for. */
  pick(word: Word): boolean {
    const { word: asked } = this.#now;
    if (this.found.at(-1) === asked) return word === asked;
    if (word !== asked) {
      this.#missed.add(word.id);
      return false;
    }
    const atOnce = !this.#missed.size;
    this.#known.tell(asked.id, atOnce);
    this.found.push(asked);
    // It comes back once, after something else.
    if (!atOnce && this.found.filter((w) => w === asked).length < 2) {
      const between =
        this.#left[0] ??
        this.#words.find((w) => !this.found.includes(w)) ??
        this.found.findLast((w) => w !== asked);
      if (!this.#left.length && between) this.#left.push(between);
      this.#left.splice(1, 0, asked);
    }
    return true;
  }
  next(): Asked {
    const word = this.#left.shift();
    if (word) {
      // After the last one there may be nothing else left to ask in between.
      this.#missed.clear();
      this.#now = this.#ask(word);
    }
    return this.#now;
  }
  #ask(word: Word): Asked {
    const others = this.#words.filter((w) => w !== word && apart(word, w, this.#known));
    const list: Word[] = [];
    // What only sounds alike is the real question once both are known.
    const close = others.find((w) => word.close?.includes(w.id));
    if (close) list.push(...others.splice(others.indexOf(close), 1));
    while (list.length < CHOICES - 1 && others.length) {
      const w = others.splice(Math.floor(this.#random() * others.length), 1)[0] as Word;
      // Nor may two of the others be mistaken for each other.
      if (!list.some((o) => o.never?.includes(w.id))) list.push(w);
    }
    list.splice(Math.floor(this.#random() * (list.length + 1)), 0, word);
    return { word, choices: list };
  }
}
