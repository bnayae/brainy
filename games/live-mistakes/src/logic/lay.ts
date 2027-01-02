import { z } from "@brainy/game-sdk";
import { type Word, word } from "./pair";

/** Two words of a set whose tongues are laid one over the other: on which mouth, and the tongue of which word. */
const lay = z.object({
  on: word.shape.id,
  over: word.shape.id,
  /** What moved, or that nothing did. */
  what: z.string().min(2).max(140),
  /** The two lie exactly on each other, so there is no place to look for. */
  same: z.boolean().optional(),
});
export type LayOf = z.infer<typeof lay>;
/** Words that differ in one sound, and what one finds out about them. */
const set = z
  .object({
    id: z.string(),
    words: z.array(word.shape.id).min(2).max(3),
    /** The colour of each word. Two that have the same sound have the same one. */
    tones: z.array(z.number().int().min(0).max(2)),
    lays: z.array(lay).min(1),
  })
  .refine((s) => s.tones.length === s.words.length, "a colour for each word")
  .refine((s) => s.lays.every((l) => [l.on, l.over].every((w) => s.words.includes(w))), "of its own words")
  .refine((s) => s.lays.every((l) => l.on !== l.over), "two different words");
export type LaySet = z.infer<typeof set>;
/** The sets, and the words that the pairs of the hall don't have. */
export const layPack = z.object({ words: z.array(word), items: z.array(set).min(1) });

/**
 * hear: touch the words and listen. lay: all of them were heard, and one tongue can be laid over the other. where: touch
 * the place where they are farthest apart. told: what moved. end: all the sets.
 */
export type LayStep = "hear" | "lay" | "where" | "told" | "end";
export interface LayState {
  set: LaySet;
  at: number;
  /** Which comparison of the set, and the two words of it: the one that the mouth says, and the one that is laid over. */
  which: number;
  lay: LayOf;
  step: LayStep;
  /** The word that the mouth says now. */
  word: Word;
  /** The word whose tongue lies over it, or nothing yet. */
  over: Word | null;
  heard: readonly string[];
  /** A place was touched where the tongues are close. */
  missed: boolean;
  /** What comes next shines. */
  hint: boolean;
}
/** What waits for the next time. */
export interface LayBegun {
  /** The sets in the order that they come this time. */
  order: string[];
  set: string;
  lay: number;
}

/** From which share of the widest gap on a place counts as the one where the tongue moved. */
const ENOUGH = 0.6;
/** Under this share of the length of the tongue there is no gap at all: the two lie on each other. */
const NONE = 0.004;
export type Point = readonly [x: number, y: number];

const far = ([a, b]: Point, [c, d]: Point) => Math.hypot(a - c, b - d);
/** How far a point is from a line that goes through all of these. */
function from(p: Point, line: readonly Point[]): number {
  let least = Number.POSITIVE_INFINITY;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]] as [Point, Point];
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1)));
    least = Math.min(least, far(p, [a[0] + x * t, a[1] + y * t]));
  }
  return least;
}
/** How far two tongues are from each other at every point of the first one. `same`: they lie on each other. */
export function gaps(one: readonly Point[], other: readonly Point[]) {
  const at = one.map((p) => from(p, other));
  const widest = at.indexOf(Math.max(...at));
  const long = one.reduce((sum, p, i) => sum + (i ? far(p, one[i - 1] as Point) : 0), 0);
  return { at, widest, same: (at[widest] ?? 0) < long * NONE };
}
/** Which point of the two lines a finger means: the closest one. */
export function meant(p: Point, one: readonly Point[], other: readonly Point[]): number {
  let [best, least] = [0, Number.POSITIVE_INFINITY];
  for (const [i, a] of one.entries()) {
    const d = Math.min(far(p, a), far(p, other[i] ?? a));
    if (d < least) [best, least] = [i, d];
  }
  return best;
}

/** Touch the words, hear them, lay one tongue over the other and find what moved. Without anything that is seen or heard. */
export class Lay {
  #sets: readonly LaySet[];
  readonly #random: () => number;
  readonly #words: ReadonlyMap<string, Word>;
  readonly #listeners = new Set<() => void>();
  #state: LayState;

  constructor(
    sets: readonly LaySet[],
    words: readonly Word[],
    saved?: unknown,
    random: () => number = Math.random,
  ) {
    this.#random = random;
    this.#words = new Map(words.map((w) => [w.id, w]));
    for (const w of sets.flatMap((s) => s.words)) if (!this.#words.has(w)) throw new Error(`No word ${w}`);
    const old = (typeof saved === "object" && saved ? saved : {}) as Partial<LayBegun>;
    const order = Array.isArray(old.order) ? old.order.map((id) => sets.find((s) => s.id === id)) : [];
    const whole = new Set(order).size === sets.length && order.every((s) => !!s);
    this.#sets = whole ? (order as LaySet[]) : this.#mix(sets);
    const at = whole ? this.#sets.findIndex((s) => s.id === old.set) : -1;
    this.#state = this.#start(Math.max(0, at), this.#sets[at]?.lays[old.lay ?? 0] ? (old.lay ?? 0) : 0);
  }
  /** Another order every time. What was last isn't first. */
  #mix(sets: readonly LaySet[], last?: LaySet): LaySet[] {
    const left = [...sets];
    const order: LaySet[] = [];
    while (left.length) {
      const from = !order.length && left.length > 1 ? left.filter((s) => s !== last) : left;
      const one = from[Math.floor(this.#random() * from.length)] as LaySet;
      order.push(one);
      left.splice(left.indexOf(one), 1);
    }
    return order;
  }
  #word(id: string) {
    return this.#words.get(id) as Word;
  }
  #start(at: number, which = 0): LayState {
    const set = this.#sets[at] as LaySet;
    const is = set.lays[which] as LayOf;
    // What moved is the same whichever of the two is laid over the other.
    const lay = this.#random() < 0.5 ? is : { ...is, on: is.over, over: is.on };
    // Whoever comes to the second comparison has heard all but the new word.
    const heard = which ? set.lays.slice(0, which).flatMap((l) => [l.on, l.over]) : [];
    return {
      set,
      at,
      which,
      lay,
      step: "hear",
      word: this.#word(lay.on),
      over: null,
      heard,
      missed: false,
      hint: false,
    };
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  get state() {
    return this.#state;
  }
  get sets() {
    return this.#sets;
  }
  get words(): Word[] {
    return this.#state.set.words.map((w) => this.#word(w));
  }
  get begun(): LayBegun | null {
    const { set, which, at, step } = this.#state;
    return step === "end" || (!at && !which && step === "hear")
      ? null
      : { order: this.#sets.map((s) => s.id), set: set.id, lay: which };
  }
  #set(s: Partial<LayState>) {
    this.#state = { ...this.#state, hint: false, ...s };
    for (const f of this.#listeners) f();
  }

  /** The one thing to do next: a word to touch, or null when it is something else. */
  get next(): string | null {
    const { step, lay, heard } = this.#state;
    return step === "hear" ? ([lay.on, lay.over].find((w) => !heard.includes(w)) ?? null) : null;
  }
  /** A word was touched: the mouth says it. While two tongues lie on each other, the touched one comes to the mouth. */
  touch(id: string) {
    const { step, set, lay, heard, over, word } = this.#state;
    if (step === "end" || !set.words.includes(id)) return;
    const now = [...new Set([...heard, id])];
    const both = now.includes(lay.on) && now.includes(lay.over);
    if (over) {
      // Touching the other one turns the two round. A third word may come once it was told what moved in these two.
      if (id === over.id) this.#set({ word: over, over: word });
      else if (id !== word.id && step === "told") this.#set({ word: this.#word(id), over: word });
      return;
    }
    this.#set({ word: this.#word(id), heard: now, step: both ? "lay" : "hear" });
  }
  /** Lays the tongue of the other word over the mouth. */
  lay() {
    const { step, lay } = this.#state;
    if (step !== "lay") return;
    this.#set({ step: "where", word: this.#word(lay.on), over: this.#word(lay.over), missed: false });
  }
  /** A place on the tongue was touched, and there the two are so far apart. */
  found(i: number, g: ReturnType<typeof gaps>) {
    if (this.#state.step !== "where") return;
    const right = g.same || (g.at[i] ?? 0) >= (g.at[g.widest] ?? 0) * ENOUGH;
    this.#set(right ? { step: "told" } : { missed: true });
  }
  /** On to what comes next. Whoever doesn't want to look for the place is told what moved. */
  go() {
    const { step, at, set, which } = this.#state;
    if (step === "where") return this.#set({ step: "told" });
    if (step === "end") {
      this.#sets = this.#mix(this.#sets, set);
      return this.#set(this.#start(0));
    }
    if (step !== "told") return;
    if (which + 1 < set.lays.length) return this.#set(this.#start(at, which + 1));
    if (at + 1 < this.#sets.length) return this.#set(this.#start(at + 1));
    this.#set({ step: "end", over: null });
  }
  hint() {
    if (!["told", "end"].includes(this.#state.step)) this.#set({ hint: true });
  }
  /** What is said of the two that lie on each other now, when it was told. */
  get what(): string | null {
    const { step, lay, word, over } = this.#state;
    return step === "told" && [lay.on, lay.over].every((w) => w === word.id || w === over?.id)
      ? lay.what
      : null;
  }
  /** Any set, from its beginning. */
  begin(id: string) {
    const at = this.#sets.findIndex((s) => s.id === id);
    if (at >= 0) this.#set(this.#start(at));
  }
}

/** The same for the tongues that are laid over each other (soFar in session.ts). */
export const laySoFar = ({ step, missed, set }: LayState) => ({
  wrong: Number(missed),
  right: Number(step === "told"),
  over: step === "told" || step === "end",
  at: set.id,
});
