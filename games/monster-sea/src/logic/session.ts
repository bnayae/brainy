import { type Keep, Lately } from "@brainy/game-sdk";
import { breathAt, caughtAt, partOf } from "./cycle";
import { joined, type Made, makes } from "./made";
import { catches, downAt } from "./pattern";
import { type Cross, type Feed, HEADS, type Round, wholeOf } from "./round";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** What went wrong the last time. */
export type Miss = "late" | "other" | "carried" | "caught";
/** Where one is on the way past the whirlpool. */
export type Phase = "plans" | "waits" | "goes" | "caught";
export interface State {
  /** At which round. */
  at: number;
  round: Round;
  /** The heads that have eaten, in all the rounds so far. */
  fed: number[];
  /** To which head one throws. */
  mark: number;
  /** A fish is in the air. */
  flies: { head: number; hit: boolean } | null;
  phase: Phase;
  /** The clock is on the water: it comes once one has tried without it. */
  clock: boolean;
  /** Where our way begins on the clock, as a part of a round. */
  arc: number;
  missed: Miss | null;
  /** How often something went wrong in this round. */
  misses: number;
  /** A hint is open. */
  hint: string | null;
  /** A point at the side is open, and everything waits. */
  point: string | null;
  /** The points that were opened. */
  seen: string[];
  done: boolean;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: string;
  fed: number[];
  /** The orders and the times that were made up, so that it comes back as it was. */
  made: readonly Made[];
}
export interface Options {
  /** What is said in each round. Which heads come down, and how long everything takes, is made up anew every time. */
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** What waited in the middle the last time, from `begun`. It may be old, or of another version. */
  saved?: unknown;
  /** Remembers which orders were there lately. */
  keep?: Keep;
  now?(): number;
  random?(): number;
}
/** So many of the last orders don't come again. */
const LATELY = 8;
const every = Array.from({ length: HEADS }, (_, i) => i);

/**
 * The game, without anything that is seen. Time goes on here by `tick`, so the view and a test see the same: which head is
 * down, what the whirlpool does, and what comes of it.
 */
export class Session {
  readonly #o: Options;
  readonly #listeners = new Set<() => void>();
  readonly #now: () => number;
  readonly #random: () => number;
  readonly #lately: Lately;
  #made: readonly Made[] = [];
  #rounds: readonly Round[] = [];
  #state: State;
  #since: number;
  /** Seconds since this round began. */
  #time = 0;
  /** When the fish lands, when one leaves, and when that is over. */
  #lands = 0;
  #left = 0;
  #ends = Number.POSITIVE_INFINITY;
  /** In how many rounds one needed no second try, but the first one that only guesses. */
  #clean = new Set<number>();

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    this.#random = o.random ?? Math.random;
    this.#lately = new Lately(o.keep, LATELY);
    if (!o.rounds.length) throw new Error("No rounds");
    const { round, fed, made } = (typeof o.saved === "object" && o.saved ? o.saved : {}) as Partial<Begun>;
    const old = joined(o.rounds, made);
    if (old) [this.#made, this.#rounds] = [made as Made[], old];
    else this.#invent();
    const at = Math.max(
      0,
      o.rounds.findIndex((r) => r.id === round),
    );
    this.#state = this.#start(at, old && Array.isArray(fed) ? every.filter((h) => fed.includes(h)) : []);
  }
  /** Other heads and other times, in all the rounds. */
  #invent() {
    this.#made = makes(this.#o.rounds, this.#lately, this.#random);
    this.#rounds = joined(this.#o.rounds, this.#made) ?? this.#o.rounds;
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#rounds;
  }
  get time() {
    return this.#time;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  #start(at: number, fed: readonly number[]): State {
    const round = this.#rounds[at] as Round;
    this.#time = 0;
    this.#lands = 0;
    this.#ends = Number.POSITIVE_INFINITY;
    // Whoever comes back to a later round has fed all those before it.
    const before = this.#rounds.slice(0, at).flatMap((r) => (r.kind === "feed" ? r.order : []));
    const mine = round.kind === "feed" ? fed.filter((h) => round.order.includes(h)) : [];
    const all = every.filter((h) => before.includes(h) || mine.includes(h));
    return {
      at,
      round,
      fed:
        round.kind === "feed" && round.order.every((h) => all.includes(h))
          ? every.filter((h) => before.includes(h))
          : all,
      mark: round.kind === "feed" ? (round.order[0] as number) : -1,
      flies: null,
      phase: "plans",
      clock: false,
      arc: 0,
      missed: null,
      misses: 0,
      hint: null,
      point: null,
      seen: [],
      done: false,
    };
  }
  /** What is in the middle now and is worth coming back to, or null. */
  get begun(): Begun | null {
    const { at, round, fed, done } = this.#state;
    const made = this.#made;
    if (done) {
      const next = this.#rounds[at + 1];
      return next ? { round: next.id, fed: [], made } : null;
    }
    return at || fed.length ? { round: round.id, fed, made } : null;
  }

  // ---- Time

  /** Something is explained, so the sea waits. */
  get still() {
    return this.#state.point !== null;
  }
  tick(dt: number) {
    if (this.still) return;
    this.#time += dt;
    const { round, flies, phase, arc } = this.#state;
    if (flies && this.#time >= this.#lands) this.#landed(flies);
    if (round.kind !== "cross") return;
    // Our way begins where its arc begins: one leaves when the hand comes there.
    if (phase === "waits") {
      const before = partOf(round.beats, this.#time - dt);
      // A hair more than that, or the hand could step over the very beginning.
      if (((arc - before + 1) % 1) * wholeOf(round.beats) <= dt + 1e-6) this.#leave();
    } else if (phase === "goes" && this.#time >= this.#ends) this.#arrived();
  }
  /** Which head is down now, or null. */
  get down(): number | null {
    const { round, done } = this.#state;
    return round.kind === "feed" && !done ? downAt(round, this.#time) : null;
  }
  /** What the whirlpool does now. */
  get breath() {
    const { round } = this.#state;
    return round.kind === "cross" ? breathAt(round.beats, this.#time) : null;
  }
  /** Which part of its round the whirlpool is at. */
  get part() {
    const { round } = this.#state;
    return round.kind === "cross" ? partOf(round.beats, this.#time) : 0;
  }

  // ---- Her heads

  /** To this head one throws from now on. */
  mark(head: number) {
    const { round, done } = this.#state;
    if (round.kind === "feed" && !done && head !== this.#state.mark && every.includes(head))
      this.#set({ mark: head });
  }
  /** Marks the next one that is hungry, to one side or the other. */
  step(by: 1 | -1) {
    const { round, fed, mark } = this.#state;
    if (round.kind !== "feed") return;
    const all = every.filter((h) => round.order.includes(h) && !fed.includes(h));
    const at = all.indexOf(mark);
    const to = all[(at + by + all.length) % all.length];
    if (to !== undefined) this.mark(to);
  }
  /** A fish can be thrown now. */
  get ready() {
    const { round, flies, done, fed, mark } = this.#state;
    return round.kind === "feed" && !flies && !done && !fed.includes(mark);
  }
  /** Throws to the head that is marked. Says whether it will be there. */
  throws(): { head: number; hit: boolean } | null {
    const { round, mark } = this.#state;
    if (!this.ready || round.kind !== "feed") return null;
    this.#lands = this.#time + round.flight;
    const flies = { head: mark, hit: round.order.includes(mark) && catches(round, mark, this.#lands) };
    this.#set({ flies, hint: null });
    return flies;
  }
  #landed({ head, hit }: { head: number; hit: boolean }) {
    const { round, fed, misses } = this.#state;
    const r = round as Feed;
    if (!hit) {
      // It was down when one threw, and not any more.
      const late = downAt(r, this.#lands - r.flight) === head;
      return this.#set({ flies: null, missed: late ? "late" : "other", misses: misses + 1 });
    }
    const all = [...fed, head];
    const done = r.order.every((h) => all.includes(h));
    const left = every.filter((h) => r.order.includes(h) && !all.includes(h));
    this.#set({ flies: null, fed: all, missed: null, hint: null, done, mark: left[0] ?? head });
    if (done) this.#solved();
  }
  /** Somebody sailed into the water of a hungry one. */
  carried() {
    const { round, done, misses } = this.#state;
    if (round.kind === "feed" && !done) this.#set({ missed: "carried", misses: misses + 1, flies: null });
  }

  // ---- Past the whirlpool

  /** Turns our way on the clock, by a part of a round. */
  turn(by: number) {
    const { round, clock, phase, arc } = this.#state;
    if (round.kind === "cross" && clock && phase === "plans")
      this.#set({ arc: (arc + by + 1) % 1, missed: null, hint: null });
  }
  /** Leaves: the first time at once, and with the clock when its hand comes to our way. */
  go() {
    const { round, phase, clock, done } = this.#state;
    if (round.kind !== "cross" || phase !== "plans" || done) return;
    if (clock) this.#set({ phase: "waits", missed: null, hint: null });
    else this.#leave();
  }
  /** One thinks again before one has left. */
  stay() {
    if (this.#state.phase === "waits") this.#set({ phase: "plans" });
  }
  #leave() {
    const { round } = this.#state;
    const r = round as Cross;
    this.#left = this.#time;
    this.#ends = this.#time + (caughtAt(r.beats, this.#time, r.crossing) ?? r.crossing);
    this.#set({ phase: "goes", arc: this.#state.clock ? this.#state.arc : partOf(r.beats, this.#time) });
  }
  /** How much of the way is over when she takes the boat, or null. */
  get caught(): number | null {
    const r = this.#state.round;
    return r.kind === "cross" ? caughtAt(r.beats, this.#left, r.crossing) : null;
  }
  #arrived() {
    this.#ends = Number.POSITIVE_INFINITY;
    if (this.caught !== null) this.taken();
    else this.passed();
  }
  /** She has the boat: by our own way, or because somebody steered into it. */
  taken() {
    const { round, phase, misses, done } = this.#state;
    if (round.kind === "cross" && phase !== "caught" && !done)
      this.#set({ phase: "caught", missed: "caught", misses: misses + 1 });
  }
  /** The boat is back at its berth, and now there is a clock. */
  back() {
    if (this.#state.phase === "caught") this.#set({ phase: "plans", clock: true });
  }
  /** One is at the next berth. */
  passed() {
    const { round, done } = this.#state;
    if (round.kind !== "cross" || done) return;
    this.#set({ done: true, phase: "plans", missed: null, hint: null });
    this.#solved();
  }
  /** Somebody steers by hand from the middle of it. */
  hand() {
    if (this.#state.phase === "goes" || this.#state.phase === "waits") {
      this.#ends = Number.POSITIVE_INFINITY;
      this.#set({ phase: "plans" });
    }
  }

  // ---- All of it

  #solved() {
    const { at, round, misses } = this.#state;
    // The first try at the whirlpool is a guess, and nobody has to know it.
    if (misses <= (round.kind === "cross" ? 1 : 2)) this.#clean.add(at);
    this.#o.onMoment(round.id);
    if (at < this.#rounds.length - 1) return;
    this.#o.onFinish({
      correct: this.#clean.size,
      total: this.#o.rounds.length,
      durationMs: this.#now() - this.#since,
    });
  }
  /** What one reads now. */
  get told(): string {
    const { round, missed, hint, done, clock, phase, flies } = this.#state;
    if (done) return round.done;
    if (hint) return round.hints[hint] ?? round.more;
    if (round.kind === "feed") {
      if (flies) return round.more;
      return missed && missed !== "caught" ? round.tells[missed] : round.more;
    }
    if (phase === "waits") return round.tells.waits;
    if (phase === "goes") return round.tells.goes;
    if (missed === "caught") return round.tells.caught;
    return clock ? round.plan : round.more;
  }
  /** A point at the side is opened, and another press closes it. */
  point(id: string | null) {
    const { round, point, seen } = this.#state;
    const to = id === point || !round.points.some((p) => p.id === id) ? null : id;
    this.#set({ point: to, seen: to && !seen.includes(to) ? [...seen, to] : seen });
  }
  /** What a hint would be about: what went wrong, or how to begin. */
  get #push(): string | null {
    const { round, missed, done, hint } = this.#state;
    if (done || hint) return null;
    return missed && round.hints[missed] ? missed : "start";
  }
  get hints() {
    return !!this.#push;
  }
  hint() {
    if (this.#push) this.#set({ hint: this.#push, point: null });
  }
  /** On to the next round, and from the last one to the beginning, where everything is made up anew. */
  next() {
    const { done, at } = this.#state;
    if (!done) return;
    if (this.#rounds[at + 1]) this.#set(this.#start(at + 1, []));
    else this.begin(0);
  }
  /** Any round, from its beginning, with other heads and other times. */
  begin(at: number) {
    if (!this.#rounds[at]) return;
    this.#invent();
    if (!at) {
      this.#since = this.#now();
      this.#clean.clear();
    }
    this.#set(this.#start(at, []));
  }
}

/** How it goes, for whoever listens around the game: each head that has eaten, and a way that came to its end. */
export const soFar = (s: State) => ({
  wrong: s.misses,
  right: s.fed.length + Number(s.done),
  over: s.done,
  at: s.round.id,
});
