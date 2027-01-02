import { type Keep, Lately } from "@brainy/game-sdk";
import { type Journey, type Moment, type Part, type Start, starts } from "./journey";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** The how manieth journey it is, since one came, from 0. */
  at: number;
  journey: Journey;
  part: Part;
  moment: Moment;
  /** Which forks were chosen wrongly at least once. */
  missed: readonly ("first" | "second")[];
  /** How much of the gap is open, from 0 to 1. */
  open: number;
  /** A hint is open. */
  hint: boolean;
}
/** What waits for the next time. */
export interface Begun {
  journey: string;
  from: Start;
}
/** What happens in the vessels, as whoever shows them tells it. */
export type Event =
  | { kind: "part"; id: Part }
  /** A fork is seen ahead, at the end of this vessel. */
  | { kind: "fork"; id: Part }
  | { kind: "again"; id: Part }
  | { kind: "beside"; yes: boolean }
  | { kind: "doing"; doing: "swim" | "round" | "hold" | "through" | "out" }
  | { kind: "open"; much: number };
export interface Options {
  journeys: readonly Journey[];
  onFinish(result: Result): void;
  onMoment(name: string): void;
  saved?: unknown;
  /** Remembers which ones were there lately. */
  keep?: Keep;
  now?(): number;
  random?(): number;
}

/** So many of the last ones don't come again. There are only four, so there is still something to find out. */
const LATELY = 2;

const came: Record<Part, Moment> = {
  trunk: "swim",
  near: "nearer",
  nearNot: "lost",
  small: "narrow",
  smallNot: "lost",
  venule: "place",
};

/** The game, without anything that is seen. */
export class Session {
  #o: Options;
  #listeners = new Set<() => void>();
  #state: State;
  #now: () => number;
  #since: number;
  readonly #random: () => number;
  readonly #lately: Lately;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#lately = new Lately(o.keep, LATELY);
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.journeys.length) throw new Error("No journeys");
    const { journey, from } = (typeof o.saved === "object" && o.saved ? o.saved : {}) as Partial<Begun>;
    const known = o.journeys.find((j) => j.id === journey);
    this.#state = this.#begin(0, known);
    if (known && starts.includes(from as Start))
      this.#state = { ...this.#state, ...this.#from(from as Start) };
  }
  /** The one that waited, or by chance one that wasn't there lately. */
  #begin(at: number, waited?: Journey): State {
    const journey = waited ?? this.#lately.other(this.#o.journeys, (j) => j.id, this.#random);
    if (!waited) this.#lately.add(journey.id);
    return {
      at,
      journey,
      part: "trunk",
      moment: "swim",
      missed: [],
      open: 0,
      hint: false,
    };
  }
  #from(part: Start): Partial<State> {
    return { part, moment: came[part], open: 0, hint: false };
  }
  get state() {
    return this.#state;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  #set(s: Partial<State>) {
    this.#state = { ...this.#state, ...s };
    for (const f of this.#listeners) f();
  }

  /** Something happened in the vessels. */
  on(e: Event) {
    const { moment, missed, part } = this.#state;
    switch (e.kind) {
      case "part": {
        const fork = e.id === "nearNot" ? "first" : e.id === "smallNot" ? "second" : null;
        this.#set({
          part: e.id,
          moment: came[e.id],
          hint: false,
          missed: fork && !missed.includes(fork) ? [...missed, fork] : missed,
        });
        break;
      }
      case "fork":
        this.#set({ moment: e.id === "trunk" ? "first" : "second", hint: false });
        break;
      case "again":
        this.#set({
          part: e.id,
          moment: e.id === "trunk" ? "first" : e.id === "near" ? "second" : "place",
          hint: false,
        });
        break;
      case "beside":
        if (moment === "place" || moment === "beside" || moment === "missed")
          this.#set({ moment: e.yes ? "beside" : "place" });
        break;
      case "doing":
        if (e.doing === "round") {
          if (part === "venule") this.#set({ moment: "missed" });
        } else if (e.doing === "hold" || e.doing === "through") this.#set({ moment: e.doing, hint: false });
        else if (e.doing === "out" && moment !== "out") {
          this.#set({ moment: "out", hint: false });
          this.#o.onMoment("arrived");
          this.#o.onFinish({
            correct: 2 - missed.length,
            total: 2,
            durationMs: this.#now() - this.#since,
          });
        }
        break;
      case "open":
        this.#set({ open: e.much });
    }
  }
  get done() {
    return this.#state.moment === "out";
  }
  /** What is worth coming back to, or null. */
  get begun(): Begun | null {
    const { journey, part, moment } = this.#state;
    // The next one is another one, and nobody knows yet which.
    if (moment === "out") return null;
    const from: Start =
      part === "venule" ? "venule" : part === "trunk" || part === "nearNot" ? "trunk" : "near";
    return from === "trunk" ? null : { journey: journey.id, from };
  }
  /** Another journey, with other turns. */
  next() {
    if (!this.done) return;
    this.#since = this.#now();
    this.#set(this.#begin(this.#state.at + 1));
  }
  /** From the beginning of one of its parts. */
  from(part: Start) {
    if (part === "trunk") this.#since = this.#now();
    this.#set({ ...this.#from(part), ...(part === "trunk" ? { missed: [] } : {}) });
  }
  /** Only where something is chosen there is something to hint at. */
  get hints() {
    const { moment, hint } = this.#state;
    return !hint && (moment === "first" || moment === "second");
  }
  hint() {
    if (this.hints) this.#set({ hint: true });
  }
}

/** How far each part is on the way. A turn that was wrong is no way at all. */
const way: Record<Part, number> = { trunk: 0, nearNot: 0, near: 1, smallNot: 1, small: 2, venule: 3 };
/** How it goes, for whoever listens around the game. */
export const soFar = ({ part, moment, journey }: State) => ({
  wrong: Number(moment === "lost" || moment === "missed"),
  right: way[part] + Number(moment === "out"),
  over: moment === "out",
  at: journey.id,
});
