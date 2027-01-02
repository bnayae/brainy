import type { Random } from "./chance";
import { freshSeed, type Marks, marksOf, type Plan, planOf, type Seed } from "./plan";
import {
  type Act,
  type Floor,
  floorOf,
  type Id,
  type Idea,
  type Point,
  type Round,
  type Script,
  sideOf,
} from "./round";
import { type Show, shows, solves } from "./shows";
import { roundsOf } from "./words";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which round. */
  at: number;
  round: Round;
  /** What the mine is like this time. */
  plan: Plan;
  floor: Floor;
  /** What the floor is for is read, and nothing has begun yet. */
  opens: boolean;
  /** What is being shown now. Whoever plays may walk away meanwhile. */
  show: Show | null;
  /** The last choice. */
  picked: Act | null;
  /** It wasn't what one expected. */
  missed: boolean;
  /** What was tried here, and isn't it, or isn't all of it. */
  tried: Act[];
  hint: boolean;
  done: boolean;
  /** The point at the side that is open, and those that were opened in this round and those like it. */
  point: Idea | null;
  seen: readonly Idea[];
  /** One can lead the wind, and showed it. */
  badge: boolean;
  /** How often it wasn't what one expected, and how often it was, in all of the rounds. */
  misses: number;
  hits: number;
}
/** What waits in the middle, for the next time: also in which mine. */
export interface Begun extends Seed {
  round: Id;
  tried: Act[];
  /** Where the first answer was the right one, and where it wasn't. */
  first: Partial<Record<Id, boolean>>;
}
/** What is remembered for good: the last mines, so that none of them comes again at once, and how hard they are. */
export interface Kept {
  level: Seed["level"];
  lately: Marks[];
}
const LATELY = 6;
function keptOf(value: unknown): Kept {
  const { level, lately } = (typeof value === "object" && value ? value : {}) as Partial<Kept>;
  const marks = (m: unknown): m is Marks => Array.isArray(m) && m.every((x) => typeof x === "string");
  return {
    level: level === 1 ? 1 : 0,
    lately: Array.isArray(lately) ? lately.filter(marks).slice(-LATELY) : [],
  };
}
export interface Options {
  scripts: readonly Script[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  /** What was remembered for good the last time, and where it goes now. It is checked too. */
  kept?: unknown;
  onKeep?(kept: Kept): void;
  random?: Random;
  now?(): number;
}
/** The questions that count. */
const COUNT: readonly Id[] = ["enters", "turns", "door", "crews", "moved", "half", "tired", "first", "wash"];
/** One sees what happens whatever one expected, so there is nothing to try again. */
const ONCE: readonly Id[] = ["enters", "turns", "moved", "half", "first"];
/** So many right answers the first time, of all those that count, and the next mines are harder. */
const KNOWS = 6;
/** Where one shows that one can lead the wind: once it is foretold where nobody showed it, and once it is sent. */
export const EARNS: readonly Id[] = ["moved", "wash"];

/** The game, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #state: State;
  #since: number;
  #now: () => number;
  #first: Partial<Record<Id, boolean>> = {};
  #kept: Kept;
  #seed!: Seed;
  #plan!: Plan;
  #rounds!: readonly Round[];

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.scripts.length) throw new Error("No rounds");
    this.#kept = keptOf(o.kept);
    const waits = this.#waits(o.saved);
    if (waits) this.#goes(waits);
    else this.#renew();
    this.#state = this.#start(0);
    if (waits) this.#resume(waits);
  }
  /** Into this mine. All of the rounds are made for it. */
  #goes(seed: Seed) {
    this.#seed = { seed: seed.seed, level: seed.level };
    this.#plan = planOf(this.#seed);
    this.#rounds = roundsOf(this.#o.scripts, this.#seed);
  }
  /** Another mine than the last ones, by chance. */
  #renew() {
    const { level, lately } = this.#kept;
    this.#goes(freshSeed(level, lately, this.#o.random ?? Math.random));
    this.#keep({ level, lately: [...lately, marksOf(this.#plan)].slice(-LATELY) });
  }
  #keep(kept: Kept) {
    this.#kept = kept;
    this.#o.onKeep?.(kept);
  }
  #waits(value: unknown): Begun | null {
    const it = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    if (!this.#o.scripts.some((r) => r.id === it.round)) return null;
    // What an older version kept tells of a mine that isn't there any more, and one begins the same round in another.
    const old = !Number.isInteger(it.seed);
    const { level, lately } = this.#kept;
    const seed = old
      ? freshSeed(level, lately, this.#o.random ?? Math.random)
      : { seed: it.seed as number, level: it.level === 1 ? (1 as const) : (0 as const) };
    return { ...(it as Begun), ...seed, tried: old ? [] : (it.tried ?? []) };
  }
  #resume({ round, tried, first }: Begun) {
    const at = this.#rounds.findIndex((r) => r.id === round);
    for (const id of COUNT) {
      const was = typeof first === "object" ? first?.[id] : undefined;
      if (typeof was === "boolean") this.#first[id] = was;
    }
    const s = this.#start(at);
    const { id, choices } = s.round;
    if (Array.isArray(tried) && !ONCE.includes(id))
      s.tried = choices.map((c) => c.act).filter((a) => tried.includes(a) && this.#stays(id, a));
    // What it is for was read already, unless nothing has begun.
    this.#state = { ...s, opens: at === 0 && s.opens };
  }
  /** Whether a choice is remembered as tried: what wasn't it, and where one listens also what was heard. */
  #stays = (id: Id, act: Act) => id === "listen" || !solves(this.#plan, id, act);
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, tried, done } = this.#state;
    const on = done ? this.#rounds[at + 1] : round;
    if (!on || this.#rounds.indexOf(on) === 0) return null;
    return { ...this.#seed, round: on.id, tried: done ? [] : tried, first: { ...this.#first } };
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#rounds;
  }
  get last() {
    return this.#state.at + 1 >= this.#rounds.length;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  #start(at: number): State {
    const round = this.#rounds[at] as Round;
    const { misses = 0, hits = 0, seen = [] } = this.#state ?? {};
    return {
      ...{
        at,
        round,
        plan: this.#plan,
        floor: floorOf(round.id),
        opens: !!round.opens,
        show: null,
        picked: null,
      },
      ...{ missed: false, tried: [], hint: false, done: false, point: null, seen },
      ...{ badge: this.#earned, misses, hits },
    };
  }
  get #earned() {
    return EARNS.every((id) => this.#first[id]);
  }

  /** Something can be chosen now. */
  get ready() {
    const { show, done, opens } = this.#state;
    return !show && !done && !opens;
  }
  act(act: Act) {
    const { round, tried } = this.#state;
    const { id } = round;
    if (!this.ready || !round.choices.some((c) => c.act === act)) return;
    const right = solves(this.#plan, id, act);
    const counts = COUNT.includes(id);
    if (counts) this.#first[id] ??= right;
    const all = this.#stays(id, act) && !tried.includes(act) ? [...tried, act] : tried;
    this.#set({
      show: shows(this.#plan, id, act),
      point: null,
      picked: act,
      missed: !right,
      tried: all,
      hint: false,
      // One listens at both before one can compare.
      done: id === "listen" ? all.length === round.choices.length : right || ONCE.includes(id),
      misses: this.#state.misses + Number(!right),
      hits: this.#state.hits + Number(right && counts),
    });
  }
  /** What was being shown is over, or whoever plays went away in the middle of it. */
  shown() {
    if (!this.#state.show) return;
    this.#set({ show: null, badge: this.#state.done ? this.#earned : this.#state.badge });
    const { done, round } = this.#state;
    if (!done) return;
    this.#o.onMoment(round.id);
    if (!this.last) return;
    const correct = COUNT.filter((id) => this.#first[id]).length;
    if (correct >= KNOWS) this.#keep({ ...this.#kept, level: 1 });
    this.#o.onFinish({
      correct,
      total: COUNT.length,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now: what to do, or what came out of it. */
  get told(): { title: string; more: string } {
    const { round, opens, show, picked, missed, hint, done } = this.#state;
    if (opens && round.opens) return round.opens;
    // While it is shown one looks, and nothing is given away.
    if (show) return { title: round.title, more: round.more };
    const open = round.points?.find((p) => p.id === this.#state.point);
    if (open) return open;
    const why = round.choices.find((c) => c.act === picked)?.tells;
    if (done) return missed && why ? { title: why, more: round.why } : { title: round.done, more: round.why };
    if (hint && round.hint) return { title: round.title, more: round.hint };
    return { title: round.title, more: why || round.more };
  }
  /** On: from what it is for into the floor, to the next round, and from the last one to the beginning. */
  next() {
    const { done, show, at, opens } = this.#state;
    if (opens) return this.#set({ opens: false });
    if (done && !show) this.#go(this.last ? 0 : at + 1);
  }
  /** The points at the sides, as long as nothing is being shown. `next`: the one that helps most now. */
  get points(): readonly (Point & { side: "left" | "right"; open: boolean; seen: boolean; next: boolean })[] {
    const { round, show, opens, point, seen } = this.#state;
    if (show || opens || !round.points) return [];
    const next = round.points.find((p) => !seen.includes(p.id));
    return round.points.map((p) => ({
      ...p,
      side: sideOf(p.id),
      open: point === p.id,
      seen: seen.includes(p.id),
      next: p === next && point !== p.id,
    }));
  }
  /** One of them was pressed. Another press closes it. */
  point(id: string) {
    const it = this.points.find((p) => p.id === id);
    if (!it) return;
    const { seen } = this.#state;
    this.#set({ point: it.open ? null : it.id, seen: it.seen ? seen : [...seen, it.id] });
  }
  #go(at: number) {
    if (!at) {
      this.#renew();
      this.#since = this.#now();
      this.#first = {};
    }
    this.#set(this.#start(at));
  }
  /** Any round, from its beginning, in another mine. Whoever comes back to one thinks about it anew. */
  begin(at: number) {
    const round = this.#rounds[at];
    if (!round) return;
    delete this.#first[round.id];
    if (at) this.#renew();
    this.#go(at);
  }
  get hints() {
    const { hint, round } = this.#state;
    return this.ready && !hint && !!round.hint;
  }
  hint() {
    if (this.hints) this.#set({ hint: true, point: null });
  }
}

/** How it goes, for whoever listens. */
export const soFar = (s: State) => ({ wrong: s.misses, right: s.hits, over: s.done, at: s.round.id });
