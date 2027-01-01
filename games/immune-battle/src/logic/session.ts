import { Battle, type Place, places, type Wave } from "./battle";
import { asks, type Comes, type Fight, type Round, type SpotId } from "./round";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which round, and which wave of it. */
  at: number;
  wave: number;
  round: Round;
  /** What came out of the last thing that was done, in words. Null: only the task is there. */
  told: string | null;
  /** It didn't bring one closer. */
  missed: boolean;
  /** In a question: what was tried, and isn't it. */
  wrong: SpotId[];
  hint: boolean;
  /** The cells have no light left. The bacteria draw back, and one tries again. */
  lost: boolean;
  done: boolean;
  /** Which circle shows what comes next, or null when it is for the player to choose. */
  next: SpotId | null;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: string;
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
/** After so many seconds in which nothing was done, a circle that helps shows itself. */
const WAITS = 7;
/** How long one sees the vessel open before it is said, in seconds. */
const OPENS = 2.6;

/** The game, without anything that is seen. The view shows `state` and `battle`, and lets the time go by with `step`. */
export class Session {
  readonly battle = new Battle();
  readonly #o: Options;
  readonly #now: () => number;
  #listeners = new Set<() => void>();
  #state: State;
  #since: number;
  #idle = 0;
  #opens = 0;
  #first = new Map<string, boolean>();

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    const saved = (typeof o.saved === "object" && o.saved ? o.saved : {}) as Partial<Begun>;
    const at = Math.max(
      0,
      o.rounds.findIndex((r) => r.id === saved.round),
    );
    this.#state = this.#start(at);
    this.#enter();
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#o.rounds;
  }
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, done } = this.#state;
    const now = done ? this.#o.rounds[at + 1] : at ? round : null;
    return now ? { round: now.id } : null;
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
      wave: 0,
      round,
      told: null,
      missed: false,
      wrong: [],
      hint: false,
      lost: false,
      done: false,
      next: null,
    };
  }
  /** What is there when a round begins. */
  #enter() {
    const { round, wave } = this.#state;
    const { battle } = this;
    // Who was called stays, and whoever jumped over that round has them too.
    if (asks(round) ? true : round.id === "hunt") battle.call();
    else if (battle.wide) battle.narrow();
    this.#idle = this.#opens = 0;
    const comes: Wave = (asks(round) ? round.wave : round.waves[wave]) ?? { germs: {}, splits: {} };
    battle.begin(comes);
    battle.calm = asks(round);
    this.#set({ next: this.#leads() });
  }
  /** Where one goes now. In the hunt one chooses, and only whoever waits long is shown a way. */
  #leads(): SpotId | null {
    const { round, done, lost, hint, wrong } = this.#state;
    if (done || lost) return null;
    if (asks(round))
      return hint ? (round.choices.find((c) => c.right && !wrong.includes(c.at))?.at ?? null) : null;
    if (round.id === "call") return "vessel";
    if (round.id === "hunt" && !hint && this.#idle < WAITS) return null;
    return this.#worst;
  }
  /** Where most of them are, or will be. */
  get #worst(): Place | null {
    const { round, wave } = this.#state;
    const comes = asks(round) ? undefined : round.waves[wave]?.germs;
    const much = (p: Place) => this.battle.at(p).length || (this.battle.left ? (comes?.[p] ?? 0) * 0.01 : 0);
    const [most] = [...places].sort((a, b) => much(b) - much(a));
    return most && much(most) ? most : null;
  }

  /** What one can do in a circle now: its word, or null when there is nothing. */
  word(spot: SpotId): string | null {
    const { round, done, lost } = this.#state;
    if (done || lost || this.#opens) return null;
    if (asks(round)) return round.choices.find((c) => c.at === spot)?.word ?? null;
    if (spot === "vessel") return round.id === "call" ? (round.words.call ?? null) : null;
    return round.words.send;
  }
  act(spot: SpotId) {
    if (!this.word(spot)) return;
    this.#idle = 0;
    const { round, wrong } = this.#state;
    if (asks(round)) {
      const choice = round.choices.find((c) => c.at === spot);
      if (!choice) return;
      if (!this.#first.has(round.id)) this.#first.set(round.id, choice.right);
      this.#set({
        told: choice.tell,
        missed: !choice.right,
        hint: false,
        wrong: choice.right || wrong.includes(spot) ? wrong : [...wrong, spot],
      });
      if (choice.right) this.#over();
      else this.#set({ next: this.#leads() });
      return;
    }
    if (spot === "vessel") {
      this.battle.call();
      this.#opens = OPENS;
      this.#tell(round, "called");
      return;
    }
    const kind = round.id === "hunt" ? "neutrophil" : "macrophage";
    if (!this.battle.at(spot).length) return this.#tell(round, "empty", true);
    // When none of them is free, the one that always lives here goes.
    const gone =
      this.battle.send(kind, spot) ?? (kind === "neutrophil" && this.battle.send("macrophage", spot));
    this.#tell(round, gone ? "sent" : "busy", !gone);
  }
  #tell(round: Fight, what: Comes, missed = false) {
    this.#set({ told: round.tells[what] ?? null, missed, hint: false });
    this.#set({ next: this.#leads() });
  }

  /** So many seconds went by. */
  step(dt: number) {
    const { battle } = this;
    const { round, done, lost, wave } = this.#state;
    const spent = battle.eaters.filter((e) => e.phase === "spent").length;
    battle.step(dt);
    if (done || lost || asks(round)) return;
    if (this.#opens) {
      this.#opens = Math.max(0, this.#opens - dt);
      if (!this.#opens) this.#over();
      return;
    }
    if (!battle.light) {
      battle.calm = true;
      battle.begin({ germs: {}, splits: {} });
      battle.calm = true;
      return this.#set({ lost: true, told: round.tells.lost ?? null, missed: true, next: null, hint: false });
    }
    if (!battle.left) {
      if (wave < round.waves.length - 1) {
        this.#set({ wave: wave + 1, told: null, missed: false });
        return this.#enter();
      }
      if (round.id !== "call") return this.#over();
      // Whoever swallowed all of them alone sees that more come in.
      return this.#enter();
    }
    if (round.id === "hunt" && battle.eaters.filter((e) => e.phase === "spent").length > spent)
      this.#set({ told: round.tells.spent ?? null, missed: false });
    this.#idle += dt;
    const next = this.#leads();
    if (next !== this.#state.next) this.#set({ next });
  }
  #over() {
    const { round, at } = this.#state;
    this.battle.calm = true;
    this.#set({ done: true, missed: false, hint: false, next: null });
    this.#o.onMoment(round.id);
    if (at < this.#o.rounds.length - 1) return;
    const questions = this.#o.rounds.filter(asks);
    this.#o.onFinish({
      correct: questions.filter((q) => this.#first.get(q.id)).length,
      total: questions.length,
      durationMs: this.#now() - this.#since,
    });
  }
  /** On to the next round, and from the last one to the beginning. After "not this time" the same one again. */
  next() {
    const { done, lost, at } = this.#state;
    if (lost) this.begin(at);
    else if (done) this.begin((at + 1) % this.#o.rounds.length);
  }
  /** Any round, from its beginning. */
  begin(at: number) {
    if (!this.#o.rounds[at]) return;
    if (!at) {
      this.#since = this.#now();
      this.#first.clear();
    }
    this.#state = this.#start(at);
    this.battle.light = 1;
    this.#enter();
  }
  get hints() {
    const { hint, done, lost } = this.#state;
    return !hint && !done && !lost && !this.#opens;
  }
  hint() {
    if (!this.hints) return;
    this.#set({ hint: true, told: this.#state.round.hint, missed: false });
    this.#set({ next: this.#leads() });
  }
}
