import { type Element, solve } from "./circuits";
import type { Round } from "./round";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
export interface Options {
  rounds: readonly Round[];
  onFinish(result: Result): void;
  onMoment(name: string): void;
  now?(): number;
}
export interface State {
  /** The switch is closed. */
  closed: boolean;
  /** The light has come all the way through the street. */
  lit: boolean;
  /** It was lit at least once. */
  done: boolean;
  hint: boolean;
}

/** What is on the wall: two cells, a lamp and the switch, in one loop. */
export const onTheWall = (shut: boolean): Element[] => [
  { id: "cell1", from: "minus", to: "cell1+", kind: "cell", volts: 3 },
  { id: "cell2", from: "cell1+", to: "plus", kind: "cell", volts: 3 },
  { id: "up", from: "plus", to: "a", kind: "wire" },
  { id: "lamp", from: "a", to: "b", kind: "lamp", ohms: 3, good: 2, most: 5 / 2 },
  { id: "down", from: "b", to: "c", kind: "wire" },
  { id: "switch", from: "c", to: "d", kind: "switch", shut },
  { id: "back", from: "d", to: "minus", kind: "wire" },
];
/** Does the lamp shine? It isn't written anywhere: the circuit is solved. */
export const shines = (shut: boolean) => solve(onTheWall(shut)).amps.lamp === 2;

/** The blackout, and the circuit that ends it. What takes time is told from outside when it is over. */
export class Session {
  #state: State = { closed: false, lit: false, done: false, hint: false };
  readonly #o: Options;
  readonly #heard = new Set<() => void>();
  #since: number;

  constructor(o: Options) {
    this.#o = o;
    this.#since = this.#now();
  }
  #now() {
    return this.#o.now?.() ?? Date.now();
  }
  #set(more: Partial<State>) {
    this.#state = { ...this.#state, ...more };
    for (const on of this.#heard) on();
  }
  readonly subscribe = (on: () => void) => {
    this.#heard.add(on);
    return () => void this.#heard.delete(on);
  };
  get state() {
    return this.#state;
  }
  get round(): Round {
    const [round] = this.#o.rounds;
    if (!round) throw new Error("there is nothing to play");
    return round;
  }
  /** Somebody moves the switch. Both ways are free at any time: that is how one finds out what it does. */
  press() {
    this.#set({ closed: !this.#state.closed, lit: false, hint: false });
  }
  /** The light has come to the end of the street. */
  arrived() {
    const { closed, lit, done } = this.#state;
    if (lit || !shines(closed)) return;
    this.#set({ lit: true, done: true });
    if (done) return;
    this.#o.onMoment(this.round.id);
    this.#o.onFinish({ correct: 1, total: 1, durationMs: this.#now() - this.#since });
  }
  /** It is dark again, as at the beginning. */
  begin() {
    this.#since = this.#now();
    this.#set({ closed: false, lit: false, done: false, hint: false });
  }
  /** What one reads now: what is made and why it doesn't work yet, or what was made and why it works. */
  get told(): { title: string; more: string } {
    const { closed, lit, done, hint } = this.#state;
    const { round } = this;
    if (lit) return { title: round.done, more: round.because };
    if (closed) return { title: round.title, more: round.runs };
    return { title: round.title, more: hint ? round.hint : done ? round.again : round.open };
  }
  get hints() {
    const { closed, hint } = this.#state;
    return !closed && !hint;
  }
  hint() {
    if (this.hints) this.#set({ hint: true });
  }
}

/** How it goes, for whoever listens. */
export const soFar = (s: State) => ({ wrong: 0, right: s.done ? 1 : 0, over: s.lit, at: "switch" });
