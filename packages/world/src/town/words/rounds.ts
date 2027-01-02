import { alike } from "@brainy/game-sdk";
import type { Shelf, Word } from "./pack";

/** So many words are asked for until a round is over, and so many pictures lie before the stall. */
export const LONG = 6;
export const CHOICES = 3;
/** So many hints each question has, and after so many misses one may take an easier one. */
export const HINTS = 2;
export const HARD = 2;
/** An example: what is asked, how one sees it, and that it is right. */
export const STEPS = [0, 1, 2] as const;
/** From here on a word is known: it was found at once so many times. */
const KNOWN = 2;

const kept = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // It holds until the street is left.
  }
};
/** Never the same one first as the time before, which is kept on the device. `like`: whether two may change places. */
function opens<A extends { id: string }>(all: A[], key: string, like: (a: A, b: A) => boolean) {
  const [first, ...others] = all;
  const other = others.findIndex((a) => first && like(first, a));
  if (first && first.id === kept(`${key}.first`) && other >= 0) {
    all[0] = all[other + 1] as A;
    all[other + 1] = first;
  }
  if (all[0]) keep(`${key}.first`, all[0].id);
  return all;
}
/** Each time in another order, by chance. */
export const fresh = <A extends { id: string }>(list: readonly A[], key: string, random: () => number): A[] =>
  opens(mixed(list, random), key, () => true);

/** How often each word was found at once. It stays on the device. */
export class Known {
  readonly key: string;
  readonly #all: Record<string, number> = {};
  /** `of`: where it is learned. */
  constructor(
    language: string,
    of: "words" | "sounds" | "press" | "now" | "days" | "thrice" | "bell" | "done" = "words",
  ) {
    this.key = `brainy.${of}.${language}`;
    try {
      const all: unknown = JSON.parse(kept(this.key) ?? "{}");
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
  /** How many of them were found already. */
  get many() {
    return Object.values(this.#all).filter((n) => n > 0).length;
  }
  /** How many of those were found already. */
  count(which: (id: string) => boolean) {
    return Object.entries(this.#all).filter(([id, n]) => n > 0 && which(id)).length;
  }
  /** A word that was missed begins again, so that it is asked for again soon. */
  tell(id: string, atOnce: boolean) {
    this.#all[id] = atOnce ? this.of(id) + 1 : 0;
    keep(this.key, JSON.stringify(this.#all));
  }
}

/**
 * A round of six, each time in another order: first what one knows least, and what was missed comes once more before the
 * end. Nothing is asked twice in a row. Where something stands on something else its `step` says so, and the steps keep
 * their order.
 */
export class Turns<A extends { id: string; step?: number }> {
  readonly #all: readonly A[];
  readonly #known: Known;
  readonly #missed = new Set<string>();
  #misses = 0;
  #left: A[];
  #now: A;
  /** What was found, in the order in which it was. */
  readonly found: A[] = [];

  constructor(all: readonly A[], known: Known, random: () => number = Math.random) {
    this.#all = all;
    this.#known = known;
    const apart = (a: A, b: A) => known.of(a.id) - known.of(b.id) || (a.step ?? 0) - (b.step ?? 0);
    const order = opens(mixed(all, random).sort(apart), known.key, (a, b) => !apart(a, b));
    const met = order.filter((w) => known.of(w.id));
    // Somebody who knows some of them already finds one of those between the new ones.
    const first = order.filter((w) => !known.of(w.id)).slice(0, met.length ? LONG - 2 : LONG);
    const fill = met.filter((w) => !first.includes(w)).slice(0, LONG - first.length);
    this.#left = first.flatMap((w, i) => (i % 2 && fill.length ? [w, fill.shift() as A] : [w]));
    this.#left.push(...fill);
    this.#now = this.#left.shift() ?? (all[0] as A);
  }
  get now(): A {
    return this.#now;
  }
  /** What was chosen in its place. */
  get missed(): readonly string[] {
    return [...this.#missed];
  }
  get over() {
    return this.found.at(-1) === this.#now && !this.#left.length;
  }
  miss(other: string) {
    this.#missed.add(other);
    this.#misses++;
  }
  /** How often something else was chosen in its place. */
  get misses() {
    return this.#misses;
  }
  /** One that is easier than this: it is learned before it, or it was found already. */
  get easier(): A | null {
    const step = (a: A) => a.step ?? 0;
    const now = this.#now;
    const all = this.#all.filter(
      (a) =>
        a.id !== now.id &&
        a !== this.found.at(-1) &&
        (step(a) < step(now) || (step(a) === step(now) && this.#known.of(a.id) > 0)),
    );
    return all.sort((a, b) => this.#known.of(b.id) - this.#known.of(a.id) || step(a) - step(b))[0] ?? null;
  }
  /** Asks for that one instead. What was asked now goes without being counted. */
  instead(): A | null {
    const to = this.easier;
    if (!to) return null;
    this.#clears();
    this.#left = this.#left.filter((a) => a !== to);
    this.#now = to;
    return to;
  }
  #clears() {
    this.#missed.clear();
    this.#misses = 0;
  }
  hit() {
    const now = this.#now;
    if (this.found.at(-1) === now) return;
    const atOnce = !this.#missed.size;
    this.#known.tell(now.id, atOnce);
    this.found.push(now);
    // It comes back once, after something else.
    if (atOnce || this.found.filter((w) => w === now).length > 1) return;
    const between =
      this.#left[0] ??
      this.#all.find((w) => !this.found.includes(w)) ??
      this.found.findLast((w) => w !== now);
    if (!this.#left.length && between) this.#left.push(between);
    this.#left.splice(1, 0, now);
  }
  next(): A {
    const next = this.#left.shift();
    if (next) {
      this.#clears();
      this.#now = next;
    }
    return this.#now;
  }
}
/** In another order, each one as likely. */
export function mixed<A>(list: readonly A[], random: () => number): A[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j] as A, all[i] as A];
  }
  return all;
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

/** A round at the stall. */
export class Round extends Turns<Word> {
  readonly #words: readonly Word[];
  readonly #known: Known;
  readonly #random: () => number;
  #asked: Asked;

  constructor(words: readonly Word[], known: Known, random: () => number = Math.random) {
    super(words, known, random);
    this.#words = words;
    this.#known = known;
    this.#random = random;
    this.#asked = this.#ask(this.now);
  }
  get asked(): Asked {
    return this.#asked;
  }
  /** Somebody chose this picture. True when it is the one that was asked for. */
  pick(word: Word): boolean {
    if (word === this.now) this.hit();
    else this.miss(word.id);
    return word === this.now;
  }
  override next(): Word {
    this.#asked = this.#ask(super.next());
    return this.now;
  }
  /** Another word with other pictures, to look at how one finds it. Nothing of one's own is there. */
  another(turn = 0): Asked | null {
    const { word, choices } = this.#asked;
    const among = () => this.#words.filter((w) => !choices.includes(w));
    const id = (w: Word) => w.id;
    const size = (w: Word) => (w === word ? 1 : this.#known.of(w.id) ? 0 : 1);
    const other = alike(this.#words, word, { among, tells: (w) => [w.id], answer: id, size }, turn);
    return other && this.#ask(other, choices);
  }
  override instead(): Word | null {
    const to = super.instead();
    if (to) this.#asked = this.#ask(to);
    return to;
  }
  #ask(word: Word, not: readonly Word[] = []): Asked {
    const others = this.#words.filter((w) => w !== word && !not.includes(w) && apart(word, w, this.#known));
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

/** So many words of a shelf were found once, and the next one opens. */
const OPENS = LONG;
/** How many shelves are open: the next one opens once one knows a little of the one before. */
export function openOf(shelves: readonly Shelf[], known: Known): number {
  const met = (s: Shelf | undefined) => s?.words.filter((w) => known.of(w.id)).length ?? 0;
  let open = 1;
  while (open < shelves.length && met(shelves[open - 1]) >= OPENS) open++;
  return open;
}
/**
 * The shelf of the next round: one of those that are open, by chance, and not the one before. What isn't known yet comes
 * first.
 */
export function shelfOf(
  shelves: readonly Shelf[],
  known: Known,
  random: () => number = Math.random,
  last: string | null = kept(`${known.key}.shelf`),
): Shelf {
  const all = shelves.slice(0, openOf(shelves, known));
  const others = all.filter((s) => s.id !== last);
  const news = others.filter((s) => s.words.some((w) => !known.has(w.id)));
  const from = news.length ? news : others.length ? others : all;
  return from[Math.floor(random() * from.length)] as Shelf;
}
/** Remembers on the device which shelf was played, for the next one. */
export const played = (shelf: Shelf, known: Known) => keep(`${known.key}.shelf`, shelf.id);
