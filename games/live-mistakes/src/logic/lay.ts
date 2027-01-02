import { z } from "@brainy/game-sdk";
import { type Word, word } from "./pair";

/** Where in the mouth two words can differ, for a finger that looks for it. */
export const places = ["tongue", "lips", "throat"] as const;
export type Place = (typeof places)[number];
/** Two words of a set whose tongues are laid one over the other: on which mouth, and the tongue of which word. */
const lay = z.object({
  on: word.shape.id,
  over: word.shape.id,
  /** What moved, or that nothing did. */
  what: z.string().min(2).max(140),
  /** The places where one sees the difference. More than one is right when more than one moves. */
  where: z.array(z.enum(places)).min(1).default(["tongue"]),
  /** The two lie exactly on each other, so there is no place to look for. */
  same: z.boolean().optional(),
});
export type LayOf = z.infer<typeof lay>;
/** Words that differ in one sound, and what one finds out about them. */
const set = z
  .object({
    id: z.string(),
    words: z.array(word.shape.id).min(2).max(3),
    /** Still in review: it is checked like the others, and no player sees it. */
    waits: z.boolean().default(false),
    /** The colour of each word. Two that have the same sound have the same one. */
    tones: z.array(z.number().int().min(0).max(2)),
    lays: z.array(lay).min(1),
    /**
     * A word may differ from one word in its vowel, and from another one in how it begins. So a set may say in which part
     * of a word to look, and at which letters.
     */
    looks: z
      .record(word.shape.id, z.object({ key: z.number().int().min(0), hot: word.shape.hot }))
      .default({}),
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
  /** Which of the two words that are compared now, in the order of the set. */
  lay: LayOf;
  step: LayStep;
  /** The word that the mouth says now. */
  word: Word;
  /** The word whose tongue lies over it, or nothing yet. */
  over: Word | null;
  heard: readonly string[];
  /**
   * A place was touched that isn't the one. little: the tongue moves there only a little. less: something moves, and
   * elsewhere more. same: nothing does.
   */
  missed: "little" | "less" | "same" | null;
  /** What comes next shines. */
  hint: boolean;
}
/** What waits for the next time. */
export interface LayBegun {
  set: string;
  lay: number;
  /** The sets of this round, in their order. */
  round?: string[];
}
/** So many sets are one round. The next one brings others. */
export const ROUND = 5;
const shuffled = <T>(all: readonly T[], random: () => number): T[] => {
  const out = [...all];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
};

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
  /** Every set there is, those of this round, and those that were seen already. */
  readonly #all: readonly LaySet[];
  #round: readonly LaySet[];
  #seen = new Set<string>();
  readonly #random: () => number;
  readonly #words: ReadonlyMap<string, Word>;
  readonly #looked = new Map<string, Word>();
  readonly #listeners = new Set<() => void>();
  #state: LayState;

  constructor(sets: readonly LaySet[], words: readonly Word[], saved?: unknown, random = Math.random) {
    this.#all = sets;
    this.#random = random;
    this.#words = new Map(words.map((w) => [w.id, w]));
    for (const s of sets)
      for (const w of [...s.words, ...Object.keys(s.looks)])
        if (!this.#words.has(w) || !s.words.includes(w)) throw new Error(`No word ${w}`);
    const old = (typeof saved === "object" && saved ? saved : {}) as Partial<LayBegun>;
    const begun = sets.find((s) => s.id === old.set);
    const round = Array.isArray(old.round) ? old.round.map((id) => sets.find((s) => s.id === id)) : [];
    // Whoever comes back finds the same round. One from before there were rounds begins with its own set.
    this.#round =
      begun && round.includes(begun) && round.every((s) => !!s)
        ? (round as LaySet[])
        : this.#draw(begun ? [begun] : []);
    const at = begun ? this.#round.indexOf(begun) : 0;
    for (const s of this.#round.slice(0, at)) this.#seen.add(s.id);
    this.#state = this.#start(at, begun?.lays[old.lay ?? 0] ? (old.lay ?? 0) : 0);
  }
  /** The sets of a round by chance, and first of all those that nobody saw yet. */
  #draw(first: readonly LaySet[] = []): LaySet[] {
    const free = shuffled(
      this.#all.filter((s) => !first.includes(s)),
      this.#random,
    );
    const fresh = free.filter((s) => !this.#seen.has(s.id));
    return [...first, ...fresh, ...free.filter((s) => !fresh.includes(s))].slice(0, ROUND);
  }
  /** A word as this set looks at it. */
  #word(id: string, set = this.#state.set): Word {
    const w = this.#words.get(id) as Word;
    const look = set.looks[id];
    if (!look) return w;
    const name = `${set.id} ${id}`;
    const made = this.#looked.get(name) ?? {
      ...w,
      hot: look.hot,
      stages: w.stages.map(({ key: _, ...s }, i) => (i === look.key ? { ...s, key: true } : s)),
    };
    this.#looked.set(name, made);
    return made;
  }
  #start(at: number, which = 0): LayState {
    const set = this.#round[at] as LaySet;
    const lay = set.lays[which] as LayOf;
    // Whoever comes to the second comparison has heard all but the new word.
    const heard = which ? set.lays.slice(0, which).flatMap((l) => [l.on, l.over]) : [];
    return {
      set,
      at,
      lay,
      step: "hear",
      word: this.#word(lay.on, set),
      over: null,
      heard,
      missed: null,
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
  /** The sets of this round. */
  get sets() {
    return this.#round;
  }
  /** Every set there is. */
  get all() {
    return this.#all;
  }
  get words(): Word[] {
    return this.wordsOf(this.#state.set);
  }
  wordsOf(set: LaySet): Word[] {
    return set.words.map((w) => this.#word(w, set));
  }
  get begun(): LayBegun | null {
    const { set, lay, at, step } = this.#state;
    const which = set.lays.indexOf(lay);
    return step === "end" || (!at && !which && step === "hear")
      ? null
      : { set: set.id, lay: which, round: this.#round.map((s) => s.id) };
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
      if (id === over.id) this.#set({ word: over, over: word, missed: null });
      else if (id !== word.id && step === "told") this.#set({ word: this.#word(id), over: word });
      return;
    }
    this.#set({ word: this.#word(id), heard: now, step: both ? "lay" : "hear" });
  }
  /** Lays the tongue of the other word over the mouth. */
  lay() {
    const { step, lay } = this.#state;
    if (step !== "lay") return;
    this.#set({ step: "where", word: this.#word(lay.on), over: this.#word(lay.over), missed: null });
  }
  /** A place on the tongue was touched, and there the two are so far apart. */
  found(i: number, g: ReturnType<typeof gaps>) {
    if (this.#state.step !== "where") return;
    if (!this.#state.lay.where.includes("tongue")) return this.#set({ missed: g.same ? "same" : "less" });
    const right = g.same || (g.at[i] ?? 0) >= (g.at[g.widest] ?? 0) * ENOUGH;
    this.#set(right ? { step: "told" } : { missed: "little" });
  }
  /** The lips were touched, or the throat. */
  feel(place: Exclude<Place, "tongue">) {
    if (this.#state.step !== "where") return;
    this.#set(this.#state.lay.where.includes(place) ? { step: "told" } : { missed: "less" });
  }
  /** On to what comes next. Whoever doesn't want to look for the place is told what moved. */
  go() {
    const { step, at, set, lay } = this.#state;
    if (step === "where") return this.#set({ step: "told" });
    if (step === "end") {
      if (this.#all.every((s) => this.#seen.has(s.id))) this.#seen.clear();
      this.#round = this.#draw();
      return this.#set(this.#start(0));
    }
    if (step !== "told") return;
    const which = set.lays.indexOf(lay) + 1;
    if (which < set.lays.length) return this.#set(this.#start(at, which));
    this.#seen.add(set.id);
    if (at + 1 < this.#round.length) return this.#set(this.#start(at + 1));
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
  /** Any set, from its beginning. One that isn't in this round comes instead of the one that is open. */
  begin(id: string) {
    const set = this.#all.find((s) => s.id === id);
    if (!set) return;
    if (!this.#round.includes(set)) this.#round = this.#round.map((s, i) => (i === this.#state.at ? set : s));
    this.#set(this.#start(this.#round.indexOf(set)));
  }
}

/** The same for the tongues that are laid over each other (soFar in session.ts). */
export const laySoFar = ({ step, missed, set }: LayState) => ({
  wrong: Number(!!missed),
  right: Number(step === "told"),
  over: step === "told" || step === "end",
  at: set.id,
});
