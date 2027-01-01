import { type Air, happens, lacks, type Show, still } from "./air";
import type { Act, Comes, Round } from "./round";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which round. */
  at: number;
  round: Round;
  air: Air;
  /** What is being shown now. Whoever plays walks around meanwhile. */
  show: Show | null;
  /** The last thing that came out. */
  came: Comes | null;
  /** It didn't bring one closer. */
  missed: boolean;
  /** How many times it did, and how many times it didn't, in this round. */
  closer: number;
  misses: number;
  /** The ways that were found already. */
  found: Act[];
  /** What was tried in a question, and isn't it. */
  wrong: Act[];
  /** A hint is open, and it is about this. */
  hint: Act | null;
  /** This round is solved. */
  done: boolean;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: string;
  air: Air;
  found: Act[];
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

/** The game, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #state: State;
  #since: number;
  #now: () => number;
  /** In which questions the first answer was the right one. */
  #first = new Map<string, boolean>();

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    this.#state = this.#start(0);
    this.#resume(o.saved);
  }
  #resume(value: unknown) {
    const { round, air, found } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const at = this.#o.rounds.findIndex((r) => r.id === round);
    if (at < 0) return;
    const s = this.#start(at);
    if (s.round.id === "bring") {
      const cloud = air?.cloud === true;
      s.air = { cloud, vapour: !cloud && air?.vapour === true };
    }
    if (s.round.id === "where" && Array.isArray(found)) {
      s.found = s.round.choices.map((c) => c.act).filter((a) => found.includes(a));
      // All of them: it was over, and begins again.
      if (s.found.length === s.round.choices.length) s.found = [];
    }
    this.#state = { ...s, show: null };
  }
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, air, found, done } = this.#state;
    if (done) {
      const next = this.#o.rounds[at + 1];
      return next ? { round: next.id, air: still, found: [] } : null;
    }
    if (!at && !air.vapour && !air.cloud) return null;
    return { round: round.id, air, found };
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#o.rounds;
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
    return {
      at,
      round,
      air: round.id === "missing" ? { vapour: false, cloud: true } : still,
      show: round.id === "where" ? { what: "fall" } : null,
      came: null,
      missed: false,
      closer: 0,
      misses: 0,
      found: [],
      wrong: [],
      hint: null,
      done: false,
    };
  }

  /** Something can be done now. */
  get ready() {
    const { show, done } = this.#state;
    return !show && !done;
  }
  /** Does one of the three. What comes of it is shown, and then the view says `shown`. */
  act(act: Act) {
    const { round, air, found, wrong } = this.#state;
    if (!this.ready || !round.choices.some((c) => c.act === act)) return;
    const out = happens(round.id, air, act);
    if (!out) return;
    const ways = round.id === "where" && !found.includes(act) ? [...found, act] : found;
    const closer = out.right || out.comes === "rises" || out.comes === "cloud";
    if (round.id === "missing" && !this.#first.has(round.id)) this.#first.set(round.id, out.right);
    this.#set({
      air: out.air,
      show: out.show,
      came: out.comes,
      missed: !closer,
      closer: this.#state.closer + Number(closer),
      misses: this.#state.misses + Number(!closer),
      found: ways,
      wrong: round.id === "missing" && !out.right && !wrong.includes(act) ? [...wrong, act] : wrong,
      hint: null,
      done: round.id === "where" ? ways.length === round.choices.length : out.right,
    });
    if (!out.show) this.#over();
  }
  /** What was being shown is over, or whoever plays went away in the middle of it. */
  shown() {
    if (!this.#state.show) return;
    this.#set({ show: null });
    this.#over();
  }
  #over() {
    const { done, round, at } = this.#state;
    if (!done) return;
    this.#o.onMoment(round.id);
    if (at < this.#o.rounds.length - 1) return;
    // Each of the two questions counts: the first answer to one, and all the ways of the other.
    this.#o.onFinish({
      correct: 1 + Number(this.#first.get("missing") ?? false),
      total: 2,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now, or null: then only the task is there. */
  get told(): string | null {
    const { round, came, done, hint, show, air } = this.#state;
    if (hint) return round.hints[hint] ?? null;
    if (done && !show) return round.tells[round.id === "where" ? "all" : "rain"] ?? null;
    // What was done stays until the next step, so one always reads what there is now.
    if (came) return round.tells[came] ?? null;
    return (air.cloud ? round.tells.ready : air.vapour ? round.tells.vapour : null) ?? null;
  }
  /** On to the next round, and from the last one to the beginning. */
  next() {
    const { done, show, at } = this.#state;
    if (done && !show) this.begin((at + 1) % this.#o.rounds.length);
  }
  /** Any round, from its beginning. */
  begin(at: number) {
    if (!this.#o.rounds[at]) return;
    if (!at) {
      this.#since = this.#now();
      this.#first.clear();
    }
    this.#set(this.#start(at));
  }
  /** What a hint would be about, or null when there is nothing left to hint at. */
  get #push(): Act | null {
    const { round, air, found, done } = this.#state;
    if (done) return null;
    if (round.id === "where") return round.choices.find((c) => !found.includes(c.act))?.act ?? null;
    return lacks(air);
  }
  get hints() {
    return !this.#state.hint && !!this.#push;
  }
  hint() {
    if (this.hints) this.#set({ hint: this.#push });
  }
}

/** How it goes, for whoever listens around the game. */
export const soFar = (s: State) => ({ wrong: s.misses, right: s.closer, over: s.done, at: s.round.id });
