import { type Keep, Lately } from "@brainy/game-sdk";
import { type Air, before, happens, lacks, type Show, still } from "./air";
import { type Act, type Comes, type Kind, kinds, type Round } from "./round";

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
  /** What was played lately, so that another script comes the next time. */
  keep?: Keep;
  random?(): number;
  now?(): number;
}

/** So many scripts aren't played again at once. */
const LATELY = 5;
const shuffled = <V>(all: readonly V[], random: () => number): V[] =>
  all
    .map((v) => ({ v, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ v }) => v);

/** The game, without anything that is seen. The view shows `state`, and tells when what it shows is over. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #state: State;
  #since: number;
  #now: () => number;
  /** In which questions the first answer was the right one. */
  #first = new Map<Kind, boolean>();
  #lately: Lately;
  #random: () => number;

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    this.#random = o.random ?? Math.random;
    this.#lately = new Lately(o.keep, LATELY);
    this.#state = this.#start(this.#draw(0));
    this.#resume(o.saved);
  }
  #resume(value: unknown) {
    const { round, air, found } = (typeof value === "object" && value ? value : {}) as Partial<Begun>;
    const same = this.#o.rounds.find((r) => r.id === round);
    if (!same) return;
    const s = this.#start(same);
    if (s.round.kind === "bring") {
      const cloud = air?.cloud === true;
      s.air = { cloud, vapour: !cloud && air?.vapour === true };
    }
    if (s.round.kind === "where" && !s.round.needs && Array.isArray(found)) {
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
      if (at + 1 >= kinds.length) return null;
      this.#next ??= this.#draw(at + 1);
      return { round: this.#next.id, air: still, found: [] };
    }
    if (!at && !air.vapour && !air.cloud) return null;
    return { round: round.id, air, found };
  }
  get state() {
    return this.#state;
  }
  /** What comes after the one that is solved. */
  #next: Round | null = null;
  /** One of the scripts of a step: the first time the one that is made for it, and then another one each time. */
  #draw(at: number): Round {
    const all = this.#o.rounds.filter((r) => r.kind === kinds[at]);
    const [first] = all;
    if (!first) throw new Error(`No rounds of ${kinds[at]}`);
    return all.some((r) => this.#lately.all.includes(r.id))
      ? this.#lately.other(all, (r) => r.id, this.#random)
      : first;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  #start(script: Round): State {
    const { kind, needs } = script;
    const known =
      this.#lately.all.includes(script.id) || script !== this.#o.rounds.find((r) => r.kind === kind);
    // Whoever knows the first way finds the water in the air sometimes, and the circles in any order.
    const warm = kind === "bring" && known && this.#random() < 0.5;
    const round =
      known && kind !== "bring" ? { ...script, choices: shuffled(script.choices, this.#random) } : script;
    return {
      at: kinds.indexOf(kind),
      round,
      air: kind === "missing" ? before(needs) : warm ? { vapour: true, cloud: false } : still,
      show: kind === "where" ? { what: "fall" } : null,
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
    const out = happens(round, air, act);
    if (!out) return;
    const ways = round.kind === "where" && out.right && !found.includes(act) ? [...found, act] : found;
    const closer = out.right || out.comes === "rises" || out.comes === "cloud";
    // All the ways of the drop are there to be found, so there none of them is a mistake.
    if (round.needs && !this.#first.has(round.kind)) this.#first.set(round.kind, out.right);
    this.#set({
      air: out.air,
      show: out.show,
      came: out.comes,
      missed: !closer,
      closer: this.#state.closer + Number(closer),
      misses: this.#state.misses + Number(!closer),
      found: ways,
      wrong: round.needs && !out.right && !wrong.includes(act) ? [...wrong, act] : wrong,
      hint: null,
      done: round.kind === "where" && !round.needs ? ways.length === round.choices.length : out.right,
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
    this.#lately.add(round.id);
    this.#o.onMoment(round.kind);
    if (at < kinds.length - 1) return;
    // Each of the two questions counts by its first answer. All the ways of the drop count once they are found.
    this.#o.onFinish({
      correct: Number(this.#first.get("where") ?? true) + Number(this.#first.get("missing") ?? false),
      total: 2,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now, or null: then only the task is there. */
  get told(): string | null {
    const { round, came, done, hint, show, air } = this.#state;
    if (hint) return round.hints[hint] ?? null;
    if (done && !show) return round.tells[round.kind === "where" ? "all" : "rain"] ?? null;
    // What was done stays until the next step, so one always reads what there is now.
    if (came) return round.tells[came] ?? null;
    return (air.cloud ? round.tells.ready : air.vapour ? round.tells.vapour : null) ?? null;
  }
  /** On to the next round, and from the last one to the beginning. */
  next() {
    const { done, show, at } = this.#state;
    if (done && !show) this.begin((at + 1) % kinds.length);
  }
  /** Any of the three, from its beginning. */
  begin(at: number) {
    if (!kinds[at]) return;
    if (!at) {
      this.#since = this.#now();
      this.#first.clear();
    }
    const same = this.#next?.kind === kinds[at] ? this.#next : null;
    this.#next = null;
    this.#set(this.#start(same ?? this.#draw(at)));
  }
  /** What a hint would be about, or null when there is nothing left to hint at. */
  get #push(): Act | null {
    const { round, air, found, done } = this.#state;
    if (done) return null;
    if (round.needs) return round.needs;
    if (round.kind === "where") return round.choices.find((c) => !found.includes(c.act))?.act ?? null;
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
export const soFar = (s: State) => ({ wrong: s.misses, right: s.closer, over: s.done, at: s.round.kind });
