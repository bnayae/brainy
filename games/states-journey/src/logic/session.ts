import { type Answer, came, range } from "./answer";
import { FULL, freeze, give } from "./heat";
import type { Point, Round, Station } from "./round";
import { vary } from "./vary";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  at: number;
  round: Round;
  /** What this station is for is being told, before its first step. */
  opens: boolean;
  /** What is in the lantern. It goes along from station to station. */
  heat: number;
  /** What the ring is turned to, where a number is asked. */
  turned: number;
  /** What is being shown now, and what came out of it. Whoever plays may walk away meanwhile. */
  show: { given: Answer; came: string } | null;
  /** What came out of the last try. */
  last: string | null;
  tried: Answer[];
  /** The point that is read now. Everything that runs stands still. */
  reads: string | null;
  /** What was read already. */
  read: string[];
  done: boolean;
  misses: number;
  hits: number;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: string;
  heat: number;
  first: Record<string, boolean>;
  /** Which numbers it had, so that they are the same when one comes back. */
  seed?: number;
}
export interface Options {
  /** As they are written. Their numbers and their order are made anew (`vary.ts`). */
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** A station is behind one, or an ability was shown. */
  onMoment(name: string): void;
  saved?: unknown;
  /** What the numbers come out of, each time that a station begins. Without it they stay as they were written. */
  seed?(): number;
  now?(): number;
}

/** The game, without anything that is seen. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #now: () => number;
  #since: number;
  #first: Record<string, boolean> = {};
  #state: State;
  #seed = 0;
  #rounds: readonly Round[] = [];

  constructor(o: Options) {
    if (!o.rounds.length) throw new Error("No rounds");
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    this.#made(o.seed?.() ?? 0);
    this.#state = this.#start(0, 0);
    this.#resume(o.saved);
  }
  #made(seed: number) {
    this.#seed = seed;
    this.#rounds = vary(this.#o.rounds, seed);
  }
  #resume(value: unknown) {
    const { round, heat, first, seed } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const at = this.#o.rounds.findIndex((r) => r.id === round);
    if (at < 0) return;
    this.#made(Number.isSafeInteger(seed) ? (seed as number) : 0);
    for (const r of this.#o.rounds.slice(0, at + 1)) {
      const was = typeof first === "object" && first ? first[r.id] : undefined;
      if (typeof was === "boolean") this.#first[r.id] = was;
    }
    this.#state = this.#start(at, typeof heat === "number" && heat >= 0 && heat <= FULL ? heat : 0);
  }
  get begun(): Begun | null {
    const { at, done, heat } = this.#state;
    const next = this.#o.rounds[done ? at + 1 : at];
    if (!next || next === this.#o.rounds[0]) return null;
    return { round: next.id, heat, first: { ...this.#first }, seed: this.#seed };
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#rounds;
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
  #start(at: number, heat: number): State {
    const round = this.#rounds[at] as Round;
    const { misses = 0, hits = 0 } = this.#state ?? {};
    // The round says what has to be in the lantern, so that any station can be a beginning.
    const has = "has" in round.asks ? round.asks.has : heat;
    return {
      at,
      round,
      opens: !!round.aim,
      heat: has,
      turned: range(round)?.from ?? 0,
      show: null,
      last: null,
      tried: [],
      reads: null,
      read: [],
      done: false,
      misses,
      hits,
    };
  }

  get ready() {
    const { show, done, reads, opens } = this.#state;
    return !show && !done && !reads && !opens;
  }
  /** Turns the ring. Warm and cold are the two ways of it. */
  turn(by: number): number {
    const r = range(this.#state.round);
    if (!r || !this.ready) return 0;
    const was = this.#state.turned;
    const to = Math.min(r.to, Math.max(r.from, this.#state.turned + by * r.step));
    if (to !== was) this.#set({ turned: to });
    return (to - was) / r.step;
  }
  /** Nothing is checked before one asks for it. */
  act(chosen?: string) {
    const { round, turned, tried, misses, hits } = this.#state;
    if (!this.ready) return;
    const given = range(round) ? turned : chosen;
    if (given === undefined || (typeof given === "string" && !round.choices.some((c) => c.act === given)))
      return;
    const what = came(round, given);
    const right = what === "right";
    this.#first[round.id] ??= right;
    this.#set({
      show: { given, came: what },
      last: what,
      tried: right || tried.includes(given) ? tried : [...tried, given],
      done: right,
      misses: misses + Number(!right),
      hits: hits + Number(right),
    });
  }
  /** What was being shown is over. */
  shown() {
    const { show, round, heat, done } = this.#state;
    if (!show) return;
    const spent = typeof show.given === "number" ? show.given : 0;
    const left =
      round.asks.what === "fill"
        ? freeze(heat, spent)
        : round.asks.what === "heat"
          ? give(heat, spent)
          : heat;
    // What didn't work out is put back: the same lantern, for another try.
    this.#set({ show: null, heat: done ? left : heat });
    if (!done) return;
    if (this.#o.rounds[this.#state.at + 1]?.at !== round.at) {
      this.#o.onMoment(`over-${round.at}`);
      if (this.able(round.at)) this.#o.onMoment(`able-${round.at}`);
    }
    if (this.last)
      this.#o.onFinish({
        correct: this.#o.rounds.filter((r) => this.#first[r.id]).length,
        total: this.#o.rounds.length,
        durationMs: this.#now() - this.#since,
      });
  }
  /**
   * A badge is for an ability and not for a success: at least one number of this station came out at the first try, and
   * one knew why as well.
   */
  able(at: Station) {
    const here = this.#o.rounds.filter((r) => r.at === at);
    const knows = (r: Round) => this.#first[r.id] === true;
    const why = here.filter((r) => r.asks.what === "why");
    return why.length > 0 && why.every(knows) && here.some((r) => r.asks.what !== "why" && knows(r));
  }
  /** Reads a point, and everything stands still until it is closed. It costs nothing. */
  read(id: string) {
    const { round, read } = this.#state;
    if (!round.points.some((p) => p.id === id)) return;
    this.#set({ reads: id, read: read.includes(id) ? read : [...read, id] });
  }
  close() {
    if (this.#state.reads) this.#set({ reads: null });
  }
  /** The next point that is worth a look. Only one of them shines. */
  get shines(): Point | null {
    const { round, read, done, opens } = this.#state;
    if (done || opens) return null;
    return round.points.find((p) => p.side === "right" && !read.includes(p.id)) ?? null;
  }
  /** What this station is for. It stays in sight through all of its steps. */
  get aim() {
    const { at, round } = this.#state;
    return this.#o.rounds.slice(0, at + 1).findLast((r) => r.at === round.at && r.aim)?.aim;
  }
  get told(): { title: string; more: string | undefined; made?: string } {
    const { round, show, last, done, opens } = this.#state;
    if (opens && round.aim) return { title: round.aim.make, more: round.aim.learn };
    if (show) return { title: round.title, more: round.more };
    if (done) return { title: round.done, more: round.why, ...(round.made && { made: round.made }) };
    return { title: round.title, more: (last && round.tells[last]) || round.more };
  }
  next() {
    const { done, show, at, heat, opens } = this.#state;
    if (opens) return this.#set({ opens: false });
    if (done && !show) this.begin(this.last ? 0 : at + 1, heat);
  }
  begin(at: number, heat = 0) {
    if (!this.#o.rounds[at]) return;
    if (!at) {
      this.#since = this.#now();
      this.#first = {};
    }
    // A station begins with numbers of its own, and keeps them to its end.
    if (this.#o.rounds[at].aim && this.#o.seed) this.#made(this.#o.seed());
    this.#set(this.#start(at, heat));
  }
  /** The first round of a station, for whoever comes straight to it. */
  station(at: Station) {
    const i = this.#o.rounds.findIndex((r) => r.at === at);
    const first = this.#o.rounds.slice(i).find((r) => "has" in r.asks)?.asks;
    if (i >= 0) this.begin(i, first && "has" in first ? first.has : 0);
  }
}
/** How it goes, for whoever listens. */
export const soFar = (s: State) => ({ wrong: s.misses, right: s.hits, over: s.done, at: s.round.id });
