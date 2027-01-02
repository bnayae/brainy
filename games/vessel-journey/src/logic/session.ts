import { type Journey, type Moment, type Part, type Start, starts } from "./journey";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface State {
  /** At which of the journeys. */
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
  at: number;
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
  now?(): number;
}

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

  constructor(o: Options) {
    this.#o = o;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    if (!o.journeys.length) throw new Error("No journeys");
    const { at, from } = (typeof o.saved === "object" && o.saved ? o.saved : {}) as Partial<Begun>;
    const known = Number.isInteger(at) && !!o.journeys[at as number];
    this.#state = this.#begin(known ? (at as number) : 0);
    if (known && starts.includes(from as Start))
      this.#state = { ...this.#state, ...this.#from(from as Start) };
  }
  #begin(at: number): State {
    return {
      at,
      journey: this.#o.journeys[at] as Journey,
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
    const { at, part, moment } = this.#state;
    if (moment === "out") return { at: (at + 1) % this.#o.journeys.length, from: "trunk" };
    const from: Start =
      part === "venule" ? "venule" : part === "trunk" || part === "nearNot" ? "trunk" : "near";
    return at || from !== "trunk" ? { at, from } : null;
  }
  /** Another journey, with other turns. */
  next() {
    if (!this.done) return;
    this.#since = this.#now();
    this.#set(this.#begin((this.#state.at + 1) % this.#o.journeys.length));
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
