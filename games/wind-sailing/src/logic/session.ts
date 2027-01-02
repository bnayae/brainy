import { courseTo, farOf, goes, ropesFor, type Spot, straight } from "./pilot";
import { type Ask, type Choice, type Rank, type Round, ranks, windAt } from "./round";
import {
  type Boat,
  best,
  NEAR,
  offOf,
  type Push,
  push,
  type Ropes,
  ropeOf,
  sail,
  type Trim,
  trimOf,
} from "./wind";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** What went wrong the last time. */
export type Miss = "stuck" | "carried";
/** One guesses, sees what comes of it, plans where that is asked, and sails. */
export type Phase = "guess" | "shows" | "plans" | "sails" | "carried";
/** How the boat stood at one moment of it, and what its sails did. */
export interface Step extends Spot {
  turn: number;
  speed: number;
  shakes: number;
}
/** So many seconds are between two steps. */
export const STEP = 0.25;
export interface Shown {
  id: string;
  /** How far the boat came by it, its way on the water, and how its ropes were held. */
  far: number;
  rope: number;
  path: Step[];
  /** It is the one that gets furthest, or one that gets anywhere at all. */
  right: boolean;
}
export interface State {
  at: number;
  round: Round;
  phase: Phase;
  /** What was guessed, and what came of it. */
  shown: Shown | null;
  /** Where one means to turn, and whether each part of that way can be sailed. */
  mark: Spot | null;
  legs: boolean[];
  /** The helm does all of it. */
  auto: boolean;
  /** Somebody else held the ropes at some time of this round. */
  led: boolean;
  missed: Miss | null;
  misses: number;
  hint: string | null;
  point: string | null;
  /** Of an open point that asks: which of its questions, and what was answered by now. */
  ask: { at: number; picked: string | null } | null;
  seen: string[];
  /** What one has shown that one can do, in all of it. */
  ranks: Rank[];
  done: boolean;
}
/** What waits in the middle, for the next time. */
export interface Begun {
  round: string;
  /** The rounds that were sailed by one's own hands. */
  own: string[];
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  /** Something was understood. Whoever is around may have something to offer, and it isn't known here what. */
  onMoment(name: string): void;
  /** Somebody can do something that matters now, and couldn't before. */
  onRank?(rank: Rank): void;
  saved?: unknown;
  now?(): number;
}
/** So near to the buoy one is there. */
export const THERE = 2.6;
/** For how long one sees what comes of a guess. */
export const SHOWS = 7;
const CARRIED = 2.6;
const still = (r: Round): Boat => ({
  ...r.start,
  speed: 0,
  spin: 0,
  does: "sails",
  since: 0,
  side: offOf(r.start.turn, r.wind) >= 0 ? 1 : -1,
});

/** What comes of a guess: the boat itself is asked, and nobody wrote down which one is right. */
export function tries(r: Round, c: Choice) {
  const from = { ...still(r), turn: "turn" in c ? c.turn : r.start.turn };
  let b = { ...from, side: (offOf(from.turn, r.wind) >= 0 ? 1 : -1) as 1 | -1 };
  const path: Step[] = [];
  const rope = "rope" in c ? c.rope : ropeOf(best(offOf(from.turn, r.wind)).boom);
  const long = 0.05;
  for (let i = 0; i <= Math.round(SHOWS / long); i++) {
    const { jib, main: _, ...to } = sail(b, { jib: rope, main: rope }, r.wind, long);
    if (i % Math.round(STEP / long) === 0)
      path.push({ x: b.x, z: b.z, turn: b.turn, speed: b.speed, shakes: jib.shakes });
    b = to;
  }
  return { far: farOf(r.start, b), rope, path };
}
/** Of sails the best one is right, and of ways each on which one gets anywhere. */
export function shows(r: Round, id: string): Shown | null {
  const all = r.guess.choices.map((c) => ({ id: c.id, ropes: "rope" in c, ...tries(r, c) }));
  const it = all.find((c) => c.id === id);
  if (!it) return null;
  const most = Math.max(...all.map((c) => c.far));
  return {
    id,
    far: it.far,
    rope: it.rope,
    path: it.path,
    right: it.ropes ? it.far === most : it.far > most * 0.5,
  };
}

/**
 * Sailing, without anything that is seen. Time goes on here by `tick`: where the boat is, what its sails do, and what comes
 * of how both ropes are held.
 */
export class Session {
  #o: Options;
  #now: () => number;
  #since: number;
  #listeners = new Set<() => void>();
  #state: State;
  /** These change with every picture, so whoever draws asks for them and isn't told. */
  #boat: Boat;
  #ropes: Ropes = { jib: 0.5, main: 0.5 };
  #push: { jib: Push; main: Push } | null = null;
  #time = 0;
  #own = new Set<string>();
  #clean = new Set<number>();

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.rounds.length) throw new Error("No rounds");
    const { round, own } = (typeof o.saved === "object" && o.saved ? o.saved : {}) as Partial<Begun>;
    if (Array.isArray(own)) for (const r of o.rounds) if (own.includes(r.id)) this.#own.add(r.id);
    const at = Math.max(
      0,
      o.rounds.findIndex((r) => r.id === round),
    );
    this.#boat = still(o.rounds[at] as Round);
    this.#state = this.#start(at);
  }
  get state() {
    return this.#state;
  }
  get rounds() {
    return this.#o.rounds;
  }
  get boat(): Readonly<Boat> {
    return this.#boat;
  }
  get ropes(): Readonly<Ropes> {
    return this.#ropes;
  }
  /** What each sail does now, or null before the first step. */
  get push() {
    return this.#push;
  }
  get time() {
    return this.#time;
  }
  /** From where the wind blows now. */
  get wind() {
    return windAt(this.#state.round, this.#state.phase === "sails" ? this.#time : 0);
  }
  /** How each rope is for the way one is on. It is what the threads of wool on a sail show. */
  get reads(): { jib: Trim; main: Trim } {
    const off = offOf(this.#boat.turn, this.wind);
    return { jib: trimOf(this.#ropes.jib, off), main: trimOf(this.#ropes.main, off) };
  }
  /**
   * What pushes the boat on the way that it is on now, with both sails held as they are best there: along it and to its
   * side, as parts of all that the sails push. It is what an explanation shows. Null: here no sail fills.
   */
  get forces(): { on: number; aside: number } | null {
    const off = offOf(this.#boat.turn, this.wind);
    const { boom, speed } = best(off);
    const { on, aside } = push(off, speed, boom);
    const all = Math.hypot(on, aside);
    return Math.abs(off) < NEAR || !all ? null : { on: on / all, aside: aside / all };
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
    this.#moor(round);
    return {
      at,
      round,
      phase: "guess",
      shown: null,
      mark: null,
      legs: [],
      auto: false,
      led: false,
      missed: null,
      misses: 0,
      hint: null,
      point: null,
      ask: null,
      seen: [],
      ranks: this.#ranks(),
      done: false,
    };
  }
  /** Back where this round begins, with sails that are half let out. */
  #moor(round: Round) {
    this.#boat = still(round);
    this.#ropes = { jib: 0.5, main: 0.5 };
    this.#push = null;
    this.#time = 0;
  }
  /** What one can do by now: everything up to there was sailed by one's own hands. */
  #ranks(): Rank[] {
    const out: Rank[] = [];
    for (const r of this.#o.rounds) {
      if (!this.#own.has(r.id)) break;
      if (r.rank) out.push(r.rank);
    }
    return ranks.filter((r) => out.includes(r));
  }
  get begun(): Begun | null {
    const { at, round, done } = this.#state;
    const own = [...this.#own];
    const next = done ? this.#o.rounds[at + 1] : round;
    if (!next) return own.length ? { round: (this.#o.rounds[0] as Round).id, own } : null;
    return at || done || own.length ? { round: next.id, own } : null;
  }

  // ---- Before one sails

  guess(id: string) {
    const { round, phase } = this.#state;
    if (phase !== "guess" && phase !== "shows") return;
    const shown = shows(round, id);
    if (shown) this.#set({ shown, phase: "shows", hint: null });
  }
  /** Goes on: from what was seen to the plan, and from there to the sea. */
  go() {
    const { round, phase, legs } = this.#state;
    if (phase === "guess" || phase === "shows") {
      this.#moor(round);
      this.#set({ phase: round.plans ? "plans" : "sails", hint: null });
    } else if (phase === "plans" && legs.length && legs.every(Boolean)) {
      this.#set({ phase: "sails", hint: null });
    }
  }
  /** Here one means to turn. Each of both ways has to be one that the wind lets a boat sail. */
  mark(at: Spot) {
    const { round, phase } = this.#state;
    if (phase !== "plans") return;
    const { start, goal, wind, banks } = round;
    const mark = { x: Math.min(banks[1], Math.max(banks[0], at.x)), z: at.z };
    this.#set({
      mark,
      legs: [straight(start, mark, wind), straight(mark, goal, wind)],
      hint: null,
    });
  }

  // ---- Both hands

  /** Holds a rope: 0 is free, and 1 is pulled in all the way. Whoever takes one has the helm. */
  hold(which: keyof Ropes, rope: number) {
    if (this.#state.phase !== "sails" || this.#state.done) return;
    this.#ropes = { ...this.#ropes, [which]: Math.min(1, Math.max(0, rope)) };
    if (this.#state.auto) this.#set({ auto: false });
  }
  pull(which: keyof Ropes, by: number) {
    this.hold(which, this.#ropes[which] + by);
  }
  /** The helm sails by itself, or gives the ropes back. */
  helm(auto: boolean) {
    const { phase, done, led } = this.#state;
    if (phase === "sails" && !done) this.#set({ auto, led: led || auto });
  }
  /** Where the helm would go now: also what a sign on the water shows. */
  get course() {
    const { round, mark } = this.#state;
    const { goal, banks } = round;
    // Until one has turned, the way leads to where one meant to.
    const to = mark && this.#boat.z > mark.z + 1 ? mark : goal;
    return courseTo(this.#boat, to, this.wind, banks);
  }

  // ---- Time

  get still() {
    return this.#state.point !== null;
  }
  tick(dt: number) {
    const { phase, done, round, auto, missed } = this.#state;
    if (this.still || done || (phase !== "sails" && phase !== "carried")) return;
    this.#time += dt;
    if (phase === "carried") {
      if (this.#time < CARRIED) return;
      this.#moor(round);
      return this.#set({ phase: "sails" });
    }
    const wind = this.wind;
    if (auto) this.#ropes = ropesFor(this.#boat, this.course, wind);
    const was = this.#boat.does;
    const { jib, main, ...boat } = sail(this.#boat, this.#ropes, wind, dt);
    this.#boat = boat;
    this.#push = { jib, main };
    if (boat.does === "stuck" && was !== "stuck")
      this.#set({ missed: "stuck", misses: this.#state.misses + 1, hint: null });
    else if (missed && boat.does === "sails" && boat.speed > 1.2) this.#set({ missed: null, hint: null });
    if (farOf(boat, round.goal) < THERE) return this.#arrived();
    const [left, right] = round.banks;
    const behind = Math.max(round.start.z, round.goal.z) + 12;
    const beyond = Math.min(round.start.z, round.goal.z) - 12;
    if (boat.x < left - 2 || boat.x > right + 2 || boat.z > behind || boat.z < beyond) {
      this.#time = 0;
      this.#set({ phase: "carried", missed: "carried", misses: this.#state.misses + 1, hint: null });
    }
  }
  #arrived() {
    const { at, round, led, misses } = this.#state;
    const had = this.#ranks();
    if (!led) this.#own.add(round.id);
    if (!led && misses <= 2) this.#clean.add(at);
    const have = this.#ranks();
    this.#set({ done: true, missed: null, hint: null, ranks: have });
    this.#o.onMoment(round.id);
    for (const r of have) if (!had.includes(r)) this.#o.onRank?.(r);
    if (at < this.#o.rounds.length - 1) return;
    this.#o.onFinish({
      correct: this.#clean.size,
      total: this.#o.rounds.length,
      durationMs: this.#now() - this.#since,
    });
  }

  // ---- What is told

  /** What to do now, or what came of it. */
  get told(): string {
    const { round, phase, missed, hint, done, legs } = this.#state;
    if (done) return round.done;
    if (hint) return round.hints[hint] ?? round.more;
    if (phase === "guess" || phase === "shows") return round.guess.asks;
    if (phase === "plans" && !(legs.length && legs.every(Boolean))) return round.tells.plan ?? round.more;
    return missed ? round.tells[missed] : round.more;
  }
  point(id: string | null) {
    const { round, point, seen } = this.#state;
    const to = id === point ? undefined : round.points.find((p) => p.id === id);
    this.#set({
      point: to?.id ?? null,
      ask: to?.asks.length ? { at: 0, picked: null } : null,
      seen: to && !seen.includes(to.id) ? [...seen, to.id] : seen,
    });
  }
  /** What the open point asks now. */
  get asks(): Ask | null {
    const { round, point, ask } = this.#state;
    return (ask && round.points.find((p) => p.id === point)?.asks[ask.at]) || null;
  }
  /** It was understood, so one can go on. */
  get answered() {
    return !!this.asks && this.#state.ask?.picked === this.asks.right;
  }
  answer(id: string) {
    const { asks, answered } = this;
    const { ask, point, round } = this.#state;
    if (!asks || !ask || answered || !asks.choices.some((c) => c.id === id)) return;
    this.#set({ ask: { ...ask, picked: id } });
    const last = ask.at === (round.points.find((p) => p.id === point)?.asks.length ?? 0) - 1;
    if (last && this.answered && point) this.#o.onMoment(point);
  }
  /** From one question to the next, and after the last one back to the boat. */
  onward() {
    const { ask, point, round } = this.#state;
    const all = round.points.find((p) => p.id === point)?.asks ?? [];
    if (ask && this.answered && ask.at < all.length - 1) this.#set({ ask: { at: ask.at + 1, picked: null } });
    else this.point(null);
  }
  get #about(): string | null {
    const { round, missed, done, hint } = this.#state;
    if (done || hint) return null;
    return missed && round.hints[missed] ? missed : "start";
  }
  get hints() {
    return !!this.#about;
  }
  hint() {
    const hint = this.#about;
    if (hint) this.#set({ hint });
  }

  // ---- From one to the next

  next() {
    const { at, done } = this.#state;
    if (done) this.begin(at < this.#o.rounds.length - 1 ? at + 1 : 0);
  }
  begin(at: number) {
    if (!this.#o.rounds[at]) return;
    if (at === 0) {
      this.#clean.clear();
      this.#since = this.#now();
    }
    this.#set(this.#start(at));
  }
}
/** The whole way as the helm would sail it, to draw it before one leaves. */
export const wayOf = (r: Round) =>
  goes(
    still(r),
    (b, t) => courseTo(b, r.goal, windAt(r, t), r.banks),
    (t) => windAt(r, t),
    (b) => farOf(b, r.goal) < THERE,
    120,
  );

/** How it goes, for whoever listens around the game. A guess that the boat tries is never a mistake. */
export const soFar = (s: State) => ({ wrong: s.misses, right: Number(s.done), over: s.done, at: s.round.id });
