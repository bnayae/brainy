import { Example, type Showing, type SoFar, show } from "@brainy/game-sdk";
import { another, madeAs } from "./legs";
import { type Other, otherChoice, otherCount, others } from "./others";
import type { Land } from "./places";
import type { Vehicle } from "./roads";
import {
  arrived,
  backTo,
  begin,
  type Choice,
  choices,
  daysSoFar,
  fromSaved,
  go,
  homeBy,
  type Leg,
  type Plan,
  soonest,
  type Trip,
  toSave,
} from "./trip";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/**
 * `opens` says what it is about. One chooses among vehicles, or where only one passes counts its days, and then rides and
 * comes somewhere. At the end one sees all of it, and may try another way.
 */
export type Phase = "opens" | "choose" | "count" | "rides" | "came" | "over";
/** What an explanation at the side is about. */
export type Point = "speed" | "sea" | "days";
/** One way that was tried at the place where one chooses. */
export interface Tried {
  by: Vehicle;
  days: number;
  /** The day one is back home with it. */
  home: number;
}
export interface Ride extends Leg {
  /** The day on which it began, and how many of its days are over. Parts of a day count too. */
  since: number;
  gone: number;
}
/** A step of the example: what goes there, how long each one takes, and which is the quickest. */
export interface Step {
  other: Other;
  step: number;
  counts: boolean;
}
export interface State {
  trip: Trip;
  phase: Phase;
  choices: readonly Choice[];
  ride: Ride | null;
  /** The leg that one came by. */
  last: Leg | null;
  /** How many days one thinks it takes, where that is asked. */
  days: number;
  /** The leg at which one chose, from the beginning of the trip. */
  fork: number | null;
  tried: readonly Tried[];
  /** The countries that were visited before one went back to try another way. */
  been: readonly Land[];
  point: Point | null;
  seen: readonly Point[];
  hints: number;
  /** One that isn't the quickest was chosen, or the days didn't fit. Nobody is told so, but help wakes up. */
  missed: boolean;
  /** How often that was so, and how often not. */
  wrong: number;
  right: number;
}
export interface Options {
  plans: readonly Plan[];
  onFinish(result: Result): void;
  onMoment(name: string): void;
  saved?: unknown;
  now?(): number;
  /** For the legs that are made while one plays. */
  random?(): number;
}
/** How long a ride takes, in seconds: each day is as long as the others, and nobody waits for long. */
const DAY = 1.15;
const LONGEST = 12;
export const secondsOf = (days: number) => Math.min(LONGEST, Math.max(4, days * DAY));
/** What the ring begins at, which is never the answer. */
const FIRST = 1;
const MOST = 40;
const HINTS = 2;

/** The journey, without anything that is seen. Time goes on by `tick`, only while one rides. */
export class Session {
  readonly #o: Options;
  readonly #listeners = new Set<() => void>();
  readonly #now: () => number;
  #since: number;
  #state: State;
  #turn = 0;
  /** Whether the first choice was the quickest, and the days that were counted were right. */
  #right = { chose: false, counted: false };
  readonly example = new Example<Step>();

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    const [plan] = o.plans;
    if (!plan) throw new Error("No journeys");
    this.#state = this.#first(plan);
    this.#again(o.saved);
  }
  get state() {
    return this.#state;
  }
  get plan() {
    return this.#state.trip.plan;
  }
  get plans() {
    return this.#o.plans;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }
  #first(plan: Plan): State {
    const trip = begin(plan);
    return {
      trip,
      phase: "opens",
      choices: choices(trip),
      ride: null,
      last: trip.legs.at(-1) ?? null,
      days: FIRST,
      fork: null,
      tried: [],
      been: [],
      point: null,
      seen: [],
      hints: 0,
      missed: false,
      wrong: 0,
      right: 0,
    };
  }
  /** What one finds again after the app was closed: the same place, and what was tried there. */
  #again(saved: unknown) {
    if (typeof saved !== "object" || !saved) return;
    const { trip: old, fork, tried, been } = saved as Partial<ReturnType<Session["keeps"]>>;
    const id = old?.plan;
    const plan = this.#o.plans.find((p) => p.id === id) ?? (typeof id === "string" ? madeAs(id) : undefined);
    const trip = plan && fromSaved(plan, old);
    const begun = plan?.leg?.came.length ?? plan?.begun?.length ?? 0;
    if (!plan || !trip || trip.legs.length < begun) return;
    this.#state = { ...this.#first(plan), trip, choices: choices(trip), last: trip.legs.at(-1) ?? null };
    const at = typeof fork === "number" && fork >= begun && fork <= trip.legs.length ? fork : null;
    if (at !== null) {
      // Where one chose, as it was before any of them was taken.
      const from = backTo(trip, at);
      const all = choices(from).flatMap(({ by }) => (tried?.includes(by) ? [this.#tries(from, by)] : []));
      const visited = Array.isArray(been) ? plan.lands.filter((l) => been.includes(l)) : [];
      this.#state = { ...this.#state, fork: at, tried: all, been: visited };
    }
    if (trip.legs.length > begun || at !== null) this.#state = { ...this.#state, ...this.#on(trip) };
  }
  /** What is kept of it. A ride that isn't over begins again. */
  get begun() {
    const { phase } = this.#state;
    return phase === "opens" ? null : this.keeps();
  }
  keeps() {
    const { trip, fork, tried, been } = this.#state;
    return { trip: toSave(trip), fork, tried: tried.map((t) => t.by), been };
  }

  // ---- What one does

  /** What the trip asks now. */
  #on(trip: Trip): Partial<State> {
    const all = choices(trip);
    const clean = { trip, choices: all, ride: null, point: null, hints: 0, missed: false, days: FIRST };
    if (arrived(trip)) return { ...clean, phase: "over" };
    if (all.length > 1) return { ...clean, phase: "choose", fork: trip.legs.length };
    return { ...clean, phase: "count" };
  }
  #tries(from: Trip, by: Vehicle): Tried {
    const then = go(from, by);
    return { by, days: then.legs.at(-1)?.days ?? 0, home: homeBy(then) };
  }
  /** Goes on from what one only reads. */
  next() {
    const { phase, trip } = this.#state;
    this.example.close();
    if (phase === "opens" || phase === "came") {
      this.#set(this.#on(trip));
      if (this.#state.phase === "over") this.#over();
    }
  }
  #over() {
    const { chose, counted } = this.#right;
    this.#o.onFinish({ correct: +chose + +counted, total: 2, durationMs: this.#now() - this.#since });
    this.#o.onMoment("arrived");
  }
  /** One sets off with this one. */
  ride(by: Vehicle) {
    const { phase, trip, choices: all, days, tried, wrong, right: hits } = this.#state;
    const way = all.find((c) => c.by === by);
    if ((phase !== "choose" && phase !== "count") || !way || !trip.aim || this.example.on) return;
    const right = phase === "choose" ? soonest(trip)[0]?.by === by : days === way.days;
    if (phase === "choose") {
      if (!tried.length) this.#right.chose = right;
    } else this.#right.counted = right;
    this.#set({
      phase: "rides",
      point: null,
      missed: !right,
      wrong: wrong + +!right,
      right: hits + +right,
      ride: { ...way, aim: trip.aim, from: trip.at, since: daysSoFar(trip), gone: 0 },
      tried:
        phase === "choose" && !tried.some((t) => t.by === by) ? [...tried, this.#tries(trip, by)] : tried,
    });
  }
  /** Time goes on, in seconds. */
  tick(dt: number) {
    const { ride } = this.#state;
    if (!ride) return;
    const gone = Math.min(ride.days, ride.gone + (dt * ride.days) / secondsOf(ride.days));
    if (gone >= ride.days) return this.arrive();
    this.#set({ ride: { ...ride, gone } });
  }
  /** The ride is over, also for whoever doesn't want to see the rest of it. */
  arrive() {
    const { ride, trip } = this.#state;
    if (!ride) return;
    const then = go(trip, ride.by);
    this.#set({ phase: "came", ride: null, trip: then, last: then.legs.at(-1) ?? null });
  }
  /** So many days more or less, where one counts them. */
  count(by: number): number {
    const { phase, days } = this.#state;
    if (phase !== "count" || this.example.on) return 0;
    const to = Math.min(MOST, Math.max(1, days + by));
    if (to !== days) this.#set({ days: to });
    return to - days;
  }
  /** Back to where one chose, and what was tried there stays. */
  other() {
    const { phase, trip, fork } = this.#state;
    if (phase !== "over" || fork === null) return;
    const been = this.stickers;
    this.#set({ ...this.#on(backTo(trip, fork)), last: trip.legs[fork - 1] ?? null, been });
  }
  /** Another leg, that nobody has seen yet, or the one that is given. */
  restart(plan = another(this.plan, this.#o.random ?? Math.random)) {
    this.example.close();
    this.#since = this.#now();
    this.#right = { chose: false, counted: false };
    this.#set(this.#first(plan));
  }

  // ---- What one finds out

  get points(): readonly Point[] {
    const { phase } = this.#state;
    if (this.example.on || (phase !== "choose" && phase !== "count")) return [];
    // Where no ship goes there is nothing to say about the sea.
    return this.#state.choices.some((c) => c.by === "ship") ? ["speed", "sea", "days"] : ["speed", "days"];
  }
  point(id: Point | null) {
    const { point, seen } = this.#state;
    if (id && !this.points.includes(id)) return;
    const to = id === point ? null : id;
    this.#set({ point: to, seen: to && !seen.includes(to) ? [...seen, to] : seen });
  }
  /** The day on which one is back home, when nothing is lost any more. */
  get home(): number {
    return homeBy(this.#state.trip);
  }
  /** The countries that were visited. Whoever has been somewhere has been there, also while another way is tried. */
  get stickers(): readonly Land[] {
    const { trip, been } = this.#state;
    return [...trip.seen, ...been.filter((l) => !trip.seen.includes(l))];
  }
  /** The last day on which one may come to where this ends, and still be home in time. */
  get latest(): number {
    const { trip } = this.#state;
    let t = trip;
    for (let [best] = soonest(t); best && !arrived(t); [best] = soonest(t)) t = go(t, best.by);
    return daysSoFar(t) + this.plan.goal - homeBy(t);
  }
  /** One counted the days of the leg that one came by. */
  get counted(): boolean {
    const { trip, fork } = this.#state;
    return fork === null || trip.legs.length - 1 > fork;
  }
  /**
   * What made the difference where one chose: the vehicle goes so many times as far in a day as the next one, or it goes no
   * further than others and its way is the shortest. Null: neither of them, or another one is quicker.
   */
  get why(): { by: Vehicle; times: number } | { by: Vehicle; short: true } | null {
    const { trip, fork } = this.#state;
    const leg = fork === null ? undefined : trip.legs[fork];
    if (fork === null || !leg) return null;
    const all = choices(backTo(trip, fork));
    const rest = all.filter((c) => c.by !== leg.by);
    if (rest.some((c) => c.days <= leg.days)) return null;
    const times = leg.speed / Math.max(...rest.map((c) => c.speed));
    if (times >= 2) return { by: leg.by, times };
    return rest.every((c) => c.km > leg.km) ? { by: leg.by, short: true } : null;
  }

  // ---- Help

  get #task(): Other | null {
    const { trip, phase, choices: all } = this.#state;
    const [to] = all;
    if (!to || (phase !== "choose" && phase !== "count")) return null;
    const same = (o: Other) => [o.from, o.to].includes(trip.at) && [o.from, o.to].includes(to.to);
    const found = others.find(same);
    // As it is now, with the weather: the other one has to come out differently from this.
    const ways = all.map(({ by, km, days }) => ({ by, km, days })).sort((a, b) => b.days - a.days);
    return found ? { ...found, ways } : null;
  }
  get asks(): boolean {
    return !!this.#task && !this.example.on;
  }
  get hints(): boolean {
    return this.asks && this.#state.hints < HINTS;
  }
  hint() {
    if (this.hints) this.#set({ hints: this.#state.hints + 1, point: null });
  }
  /** Another one like it, step by step. Nothing of one's own changes meanwhile. */
  shows(way: Showing) {
    const task = this.#task;
    if (!task) return;
    show(this.example, way, () => {
      const counts = this.#state.phase === "count";
      const other = (counts ? otherCount : otherChoice)(task, this.#turn++);
      return other ? [0, 1, 2].map((step) => ({ other, step, counts })) : [];
    });
    this.#set({ point: null });
  }
}

/** How it goes, for the door to help. */
export const soFar = ({ phase, wrong, right, trip }: State): SoFar => ({
  wrong,
  right,
  over: phase === "over",
  at: trip.at,
});
