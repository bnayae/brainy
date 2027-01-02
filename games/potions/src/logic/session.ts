import {
  type Ask,
  answerOf,
  isRight,
  keyOf,
  type Potion,
  potionOf,
  type Side,
  sideOf,
  sum,
  type Task,
  TOLD,
  task,
} from "./item";
import { LATELY, make, type Random, shuffled } from "./made";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** A potion that can be made here, and what is asked of it, from the first to the last. */
export interface Recipe {
  id: Potion;
  asks: readonly Ask[];
}
/** What one is asked about what one saw: how it is so. The right one is always the first of its answers. */
export const WHYS = {
  light: ["gone", "fast"],
  ice: ["heat", "melt"],
  colour: ["even", "rules"],
} as const;
export type Why = (typeof WHYS)[Potion][number];
/** A potion on one's own shelf. */
export interface Bottle {
  potion: Potion;
  side: Side;
}
/** opens: what one makes in this room is told. ask: one guesses. runs: one sees what happens. off: it came out another way,
 * and one sees why. Then one tries something else, or another one of the kind where all of it was seen (`told`). why: how is that so? fill: it worked, and one fills a bottle. done: it stands on the shelf. */
export type Phase = "opens" | "ask" | "runs" | "off" | "why" | "fill" | "done";
export interface State {
  potion: Potion;
  task: Task;
  phase: Phase;
  /** What was guessed, by its place in the full list of answers. */
  chosen: number | null;
  /** What was guessed and came out another way. */
  tried: readonly number[];
  why: { of: Why; order: readonly number[]; tried: readonly number[] } | null;
  hints: number;
  /** The point at the side that is open, and those that were opened. */
  point: string | null;
  seen: readonly string[];
  /** The potions of this round. */
  shelf: readonly Bottle[];
  /** How often something came out another way, and how often it came out, in all. */
  misses: number;
  hits: number;
  /** Whoever can tell how all three work has the badge. It came just now, or some time ago. */
  badge: "now" | "had" | null;
}
/** Where one is with one potion: how many kinds are open, and how many in a row went well. */
interface Rung {
  at: number;
  run: number;
}
/** What stays on the device. */
export interface Kept {
  rungs: Record<Potion, Rung>;
  lately: Partial<Record<Ask, string[]>>;
  known: Why[];
  /** The potions that still come before all of them were there. */
  next: Potion[];
  shelf: Bottle[];
  clean: number;
  task: Task | null;
  tried: number[];
  opened: boolean;
  badge: boolean;
}
export interface Options {
  recipes: readonly Recipe[];
  onFinish(result: Result): void;
  onMoment(name: string): void;
  saved?: unknown;
  random?: Random;
  now?(): number;
}
/** So many bottles stand on the shelf, and then it is full. */
export const SHELF = 6;
export const HINTS = 2;
/** So many without a mistake or a hint open the next kind. So many mistakes in one lead back to what is easier. */
const UP = 2;
const DOWN = 2;
/** How often one is asked again about what one already knows. */
const AGAIN = 0.2;

const isList = (v: unknown): v is unknown[] => Array.isArray(v);
const record = (v: unknown) => (typeof v === "object" && v ? v : {}) as Record<string, unknown>;

/** The room of potions, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  readonly #o: Options;
  readonly #r: Random;
  readonly #now: () => number;
  readonly #listeners = new Set<() => void>();
  #state: State;
  #kept: Kept;
  #since: number;
  /** How often in a row something came out another way. */
  #wrong = 0;
  /** Only this potion, as it was chosen in the menu. */
  #only: Potion | null = null;

  constructor(o: Options) {
    this.#o = o;
    this.#r = o.random ?? Math.random;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.recipes.length) throw new Error("No potions");
    this.#kept = this.#read(o.saved);
    const { task: waits, tried, opened } = this.#kept;
    const start = waits ?? this.#make();
    this.#state = {
      ...this.#fresh(start),
      phase: opened ? "ask" : "opens",
      tried: waits ? tried.filter((i) => !isRight(waits, i)) : [],
      seen: [],
      shelf: this.#kept.shelf,
      misses: 0,
      hits: 0,
      badge: this.#kept.badge ? "had" : null,
    };
  }
  /** Reads what was kept, whatever is there. */
  #read(value: unknown): Kept {
    const v = record(value);
    const ids = this.#o.recipes.map((r) => r.id);
    const rungs = Object.fromEntries(
      this.#o.recipes.map(({ id, asks }) => {
        const { at, run } = record(record(v.rungs)[id]);
        const whole = (n: unknown, most: number) =>
          Number.isInteger(n) ? Math.max(0, Math.min(most, n as number)) : 0;
        return [id, { at: whole(at, asks.length - 1), run: whole(run, UP - 1) }];
      }),
    ) as Record<Potion, Rung>;
    const all = this.#o.recipes.flatMap((r) => r.asks);
    const lately = Object.fromEntries(
      all.map((ask) => {
        const was = record(v.lately)[ask];
        return [ask, isList(was) ? was.filter((k) => typeof k === "string").slice(-LATELY) : []];
      }),
    );
    const waits = task.safeParse(v.task);
    const mine = waits.success && all.includes(waits.data.ask);
    const whys = ids.flatMap((id) => WHYS[id] as readonly Why[]);
    const shelf = (isList(v.shelf) ? v.shelf : []).flatMap((b) => {
      const { potion, side } = record(b);
      const fine = ids.includes(potion as Potion) && ["acid", "even", "base"].includes(side as string);
      return fine ? [{ potion, side } as Bottle] : [];
    });
    return {
      rungs,
      lately,
      known: isList(v.known) ? whys.filter((w) => (v.known as unknown[]).includes(w)) : [],
      next: isList(v.next) ? ids.filter((id) => (v.next as unknown[]).includes(id)) : [],
      shelf: shelf.slice(0, SHELF - 1),
      clean: Number.isInteger(v.clean) ? Math.max(0, Math.min(SHELF, v.clean as number)) : 0,
      task: mine ? waits.data : null,
      tried: isList(v.tried) ? [0, 1, 2].filter((i) => (v.tried as unknown[]).includes(i)) : [],
      opened: v.opened === true,
      badge: v.badge === true,
    };
  }

  /** A new one: another potion than the last, and of what is open there mostly what was opened last. */
  #make(): Task {
    const k = this.#kept;
    const last = this.#state?.potion;
    let potion = this.#only;
    if (!potion) {
      if (!k.next.length) {
        k.next = shuffled(
          this.#o.recipes.map((r) => r.id),
          this.#r,
        );
        if (k.next.length > 1 && k.next[0] === last) k.next.push(k.next.shift() as Potion);
      }
      potion = k.next.shift() as Potion;
    }
    const recipe = this.#o.recipes.find((r) => r.id === potion) ?? (this.#o.recipes[0] as Recipe);
    const { at } = k.rungs[recipe.id];
    const level = this.#r() < 0.6 ? at : Math.floor(this.#r() * (at + 1));
    const ask = recipe.asks[level] as Ask;
    return this.#new(ask, level);
  }
  #new(ask: Ask, level: number): Task {
    this.#kept.lately[ask] ??= [];
    const lately = this.#kept.lately[ask];
    const made = make(ask, level, lately, this.#r);
    lately.push(keyOf(made));
    if (lately.length > LATELY) lately.shift();
    return made;
  }
  /** Another one of the same kind, or of an easier kind of the same potion. */
  #like(): Task {
    const { potion, task: t } = this.#state;
    const asks = this.#o.recipes.find((r) => r.id === potion)?.asks ?? [t.ask];
    const level = Math.min(asks.indexOf(t.ask), this.#kept.rungs[potion].at);
    return this.#new(asks[level] as Ask, level);
  }
  #fresh(t: Task) {
    return { potion: potionOf(t.ask), task: t, chosen: null, tried: [], why: null, hints: 0, point: null };
  }
  get state() {
    return this.#state;
  }
  get recipes() {
    return this.#o.recipes;
  }
  /** Something can be guessed now. */
  get ready() {
    const { phase } = this.#state;
    return phase === "ask" || phase === "why" || (phase === "off" && !this.told);
  }
  /** It came out another way, and one saw all of it: what is left is to go on. */
  get told() {
    return this.#state.phase === "off" && TOLD.includes(this.#state.task.ask);
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  /** What stays for the next time. */
  get kept(): Kept {
    const { task: t, tried, phase, shelf } = this.#state;
    const over = phase === "fill" || phase === "done" || this.told;
    return {
      ...this.#kept,
      // A shelf that is full was already counted.
      shelf: shelf.length < SHELF ? [...shelf] : [],
      task: over ? null : t,
      tried: over ? [] : [...tried],
      opened: phase !== "opens",
    };
  }
  /** Something waits in the middle that is worth coming back to. */
  get waits() {
    return this.#state.phase !== "opens";
  }

  /** The answers as they stand on the floor, by their place in the full list. */
  get order(): readonly number[] {
    return this.#state.why?.order ?? this.#state.task.order;
  }
  /** Is this place on the floor still worth a try? */
  open(place: number) {
    const i = this.order[place];
    const { tried, why } = this.#state;
    return this.ready && i !== undefined && !(why ?? { tried }).tried.includes(i);
  }
  /** One stands at this place and decides for it. Only now one sees what happens. */
  choose(place: number) {
    if (!this.open(place)) return false;
    const i = this.order[place] as number;
    const { why, phase } = this.#state;
    if (phase === "why" && why) {
      if (i) {
        this.#set({ why: { ...why, tried: [...why.tried, i] }, misses: this.#state.misses + 1 });
        return true;
      }
      if (!this.#kept.known.includes(why.of)) this.#kept.known.push(why.of);
      this.#o.onMoment(why.of);
      this.#set({ phase: "fill", chosen: i });
      return true;
    }
    this.#set({ phase: "runs", chosen: i, point: null });
    return true;
  }
  /** What was shown is over. */
  over() {
    const { phase, chosen, task: t, tried, misses, hits } = this.#state;
    if (phase !== "runs" || chosen === null) return;
    if (!isRight(t, chosen)) {
      this.#wrong++;
      const { potion } = this.#state;
      this.#kept.rungs[potion].run = 0;
      // Too hard for now: what is easier comes first, and nobody is told.
      if (this.#wrong >= DOWN) {
        this.#wrong = 0;
        this.#kept.rungs[potion].at = Math.max(0, this.#kept.rungs[potion].at - 1);
      }
      return this.#set({ phase: "off", tried: [...tried, chosen], misses: misses + 1 });
    }
    this.#climb();
    const why = this.#why();
    this.#set({ phase: why ? "why" : "fill", hits: hits + 1, why, hints: 0 });
  }
  #climb() {
    const { potion, hints } = this.#state;
    const rung = this.#kept.rungs[potion];
    const top = (this.#o.recipes.find((r) => r.id === potion)?.asks.length ?? 1) - 1;
    if (!this.#wrong && !hints) {
      this.#kept.clean++;
      if (++rung.run >= UP) this.#kept.rungs[potion] = { at: Math.min(top, rung.at + 1), run: 0 };
    } else rung.run = 0;
    this.#wrong = 0;
  }
  /** One is asked how it is so until one knows it, and then only now and then. */
  #why(): State["why"] {
    const all = WHYS[this.#state.potion] as readonly Why[];
    const fresh = all.filter((w) => !this.#kept.known.includes(w));
    if (!fresh.length && this.#r() > AGAIN) return null;
    const of = shuffled(fresh.length ? fresh : all, this.#r)[0] as Why;
    return { of, order: shuffled([0, 1, 2], this.#r), tried: [] };
  }
  /** Of each potion one told how it is so, all there is to tell, and made two kinds of exercises alone, each more than once,
   * with no mistake or hint. */
  #able() {
    const { known, rungs } = this.#kept;
    return this.#o.recipes.every(
      ({ id }) => rungs[id].at > 1 && (WHYS[id] as readonly Why[]).every((w) => known.includes(w)),
    );
  }
  /** The potion goes into a bottle of one's own, and onto the shelf. */
  fill() {
    const { phase, potion, task: t, shelf } = this.#state;
    if (phase !== "fill") return;
    const side = t.ask === "left" ? sideOf(sum(t.pours)) : t.ask === "hid" ? sideOf(t.had + t.pour) : "even";
    const now = [...shelf, { potion, side }];
    const gains = !this.#kept.badge && this.#able();
    this.#kept.badge ||= gains;
    this.#set({ phase: "done", shelf: now, badge: gains ? "now" : this.#kept.badge ? "had" : null });
    this.#o.onMoment(t.ask);
    if (now.length < SHELF) return;
    const time = this.#now();
    this.#o.onFinish({ correct: this.#kept.clean, total: SHELF, durationMs: time - this.#since });
    this.#since = time;
    this.#kept.clean = 0;
  }
  /** Goes on, wherever there is only one way. */
  next() {
    const { phase, shelf } = this.#state;
    if (phase === "opens") return this.#set({ phase: "ask" });
    if (this.told) return this.#set({ ...this.#fresh(this.#like()), phase: "ask" });
    if (phase !== "done") return;
    this.#set({ ...this.#fresh(this.#make()), phase: "ask", shelf: shelf.length < SHELF ? shelf : [] });
  }
  /** Only this potion from now on, or all of them in turn. What was being made makes room. */
  begin(potion: Potion | null) {
    this.#only = potion;
    const { shelf } = this.#state;
    this.#set({ ...this.#fresh(this.#make()), phase: "ask", shelf: shelf.length < SHELF ? shelf : [] });
  }
  get only() {
    return this.#only;
  }
  hint() {
    const { hints } = this.#state;
    if (this.ready && hints < HINTS) this.#set({ hints: hints + 1 });
  }
  /** Opens a point at the side, or closes it. */
  point(id: string | null) {
    const { point, seen } = this.#state;
    const now = id === point ? null : id;
    this.#set({ point: now, seen: now && !seen.includes(now) ? [...seen, now] : seen });
  }
}
/** How it goes, for whoever offers help. */
export const soFar = (s: State) => ({
  wrong: s.misses,
  right: s.hits,
  over: s.phase === "fill" || s.phase === "done",
  at: `${keyOf(s.task)}${s.why?.of ?? ""}`,
});
/** Another exercise of the same kind, to look at together. It never has the answer of one's own. */
export function another(t: Task, random: Random = Math.random): Task {
  const told = (x: Task) => ("of" in x ? x.of[answerOf(x)] : answerOf(x));
  const size = (x: Task) => keyOf(x).replace(/\D/g, "").length;
  const all = Array.from({ length: 24 }, () => make(t.ask, t.level, [keyOf(t)], random));
  const others = all.filter((x) => told(x) !== told(t)).sort((a, b) => size(a) - size(b));
  return others[0] ?? (all[0] as Task);
}
