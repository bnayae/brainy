import { type Act, type Floor, floorOf, type Id, type Idea, type Point, type Round, sideOf } from "./round";
import { type Show, shows, solves } from "./shows";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which round. */
  at: number;
  round: Round;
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
/** What waits in the middle, for the next time. */
export interface Begun {
  round: Id;
  tried: Act[];
  /** Where the first answer was the right one, and where it wasn't. */
  first: Partial<Record<Id, boolean>>;
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  now?(): number;
}
/** The questions that count. */
const COUNT: readonly Id[] = ["enters", "turns", "door", "crews", "moved", "half", "tired", "first", "wash"];
/** One sees what happens whatever one expected, so there is nothing to try again. */
const ONCE: readonly Id[] = ["enters", "turns", "moved", "half", "first"];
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

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    this.#state = this.#start(0);
    this.#resume(o.saved);
  }
  #resume(value: unknown) {
    const { round, tried, first } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const at = this.#o.rounds.findIndex((r) => r.id === round);
    if (at < 0) return;
    for (const id of COUNT) {
      const was = typeof first === "object" ? first?.[id] : undefined;
      if (typeof was === "boolean") this.#first[id] = was;
    }
    const s = this.#start(at);
    const { id, choices } = s.round;
    if (Array.isArray(tried) && !ONCE.includes(id))
      s.tried = choices.map((c) => c.act).filter((a) => tried.includes(a) && this.#stays(id, a));
    this.#state = { ...s, opens: false };
  }
  /** Whether a choice is remembered as tried: what wasn't it, and where one listens also what was heard. */
  #stays = (id: Id, act: Act) => id === "listen" || !solves(id, act);
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, tried, done } = this.#state;
    const on = done ? this.#o.rounds[at + 1] : round;
    if (!on || this.#o.rounds.indexOf(on) === 0) return null;
    return { round: on.id, tried: done ? [] : tried, first: { ...this.#first } };
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#o.rounds;
  }
  get last() {
    return this.#state.at + 1 >= this.#o.rounds.length;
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
    const round = this.#o.rounds[at] as Round;
    const { misses = 0, hits = 0, seen = [] } = this.#state ?? {};
    return {
      ...{ at, round, floor: floorOf(round.id), opens: !!round.opens, show: null, picked: null },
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
    const right = solves(id, act);
    const counts = COUNT.includes(id);
    if (counts) this.#first[id] ??= right;
    const all = this.#stays(id, act) && !tried.includes(act) ? [...tried, act] : tried;
    this.#set({
      show: shows(id, act),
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
    this.#o.onFinish({
      correct: COUNT.filter((id) => this.#first[id]).length,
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
    const why = picked && round.tells[picked];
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
      this.#since = this.#now();
      this.#first = {};
    }
    this.#set(this.#start(at));
  }
  /** Any round, from its beginning. Whoever comes back to one thinks about it anew. */
  begin(at: number) {
    const round = this.#o.rounds[at];
    if (!round) return;
    delete this.#first[round.id];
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
