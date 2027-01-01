import { climb, ground, pick, type Rung, rungOf, shuffled } from "./ladder";
import type { Line, RiddleTask } from "./riddle-item";

/** What comes out of a line. */
export const sumOf = (t: RiddleTask, i: number): number => {
  const [a, b] = t.lines[i] ?? [0, 0];
  return a * t.values[0] + b * t.values[1];
};
const single = ([a, b]: Line) => !a || !b;
/** The line that one can begin with, as there is only one thing in it, or -1 when each has two. */
export const startOf = (t: RiddleTask): number => t.lines.findIndex(single);

/** A number instead of what is asked for: what the other one has to be then, and which lines come out. */
export interface Tried {
  values: [number | null, number | null];
  /** What comes out of each line, or null where one can't tell. */
  sums: [number | null, number | null];
}
export function tryOut(t: RiddleTask, guess: number): Tried {
  const values: Tried["values"] = [null, null];
  values[t.asks] = guess;
  const other = t.asks ? 0 : 1;
  t.lines.forEach((l, i) => {
    if (values[other] !== null || !l[t.asks] || !l[other]) return;
    const rest = (sumOf(t, i) - l[t.asks] * guess) / l[other];
    if (Number.isInteger(rest) && rest > 0) values[other] = rest;
  });
  const sums = t.lines.map(([a, b]) => {
    const [p, q] = values;
    if ((a && p === null) || (b && q === null)) return null;
    return a * (p ?? 0) + b * (q ?? 0);
  }) as Tried["sums"];
  return { values, sums };
}

/** The right number and two others. With each of them one line of the two still comes out, so it is the other that tells. */
export function numbersOf(t: RiddleTask, random: () => number): number[] {
  const right = t.values[t.asks];
  const near = [t.values[t.asks ? 0 : 1], ...[-4, -3, -2, -1, 1, 2, 3, 4].map((d) => right + d)];
  const good = near.filter((n, i) => {
    if (n === right || n < 1 || near.indexOf(n) !== i) return false;
    const { sums } = tryOut(t, n);
    return sums.every((s) => s !== null && s > 0);
  });
  const wrong = shuffled(good, random).slice(0, 2);
  return [right, ...wrong].sort((a, b) => a - b);
}

/** What the two lines make together: only the first thing is left, twice, because the second one is added and taken away. */
export const bothOf = (t: RiddleTask): number => sumOf(t, 0) + sumOf(t, 1);

/**
 * value: what the thing that is asked for is worth. start: which line one begins with. both: what comes out when both
 * lines are added, where none of them is enough.
 */
export type RiddleAsk =
  | { is: "value"; of: readonly number[] }
  | { is: "start"; of: readonly [0, 1] }
  | { is: "both"; of: readonly ("twice" | "once" | "other")[] };

export interface RiddleKept extends Rung {
  lately: string[];
}
export const RIDDLE_TOP = 4;
const LATELY = 3;
export const riddleNothing: RiddleKept = { ...ground, lately: [] };
export function riddleKeptOf(value: unknown): RiddleKept {
  const lately = (value as Partial<RiddleKept> | null)?.lately;
  return {
    ...rungOf(value, RIDDLE_TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}
export interface RiddleState {
  task: RiddleTask;
  ask: RiddleAsk;
  /** `unsure`: what was chosen last isn't it. */
  phase: "ask" | "unsure" | "done";
  chosen: number | null;
  tried: readonly number[];
  missed: number;
  hints: number;
  helped: number;
  solved: number;
}
export interface RiddleOptions {
  tasks: readonly RiddleTask[];
  kept: RiddleKept;
  keep(kept: RiddleKept): void;
  random?(): number;
}
export const RIDDLE_HINTS = 3;

/** The riddle on the board of the café, without anything that is seen. */
export class Riddle {
  #o: RiddleOptions;
  #random: () => number;
  #rung: RiddleKept;
  #state: RiddleState;

  constructor(o: RiddleOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): RiddleState {
    return this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): RiddleState {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    return {
      task,
      ask: { is: "value", of: numbersOf(task, this.#random) },
      phase: "ask",
      chosen: null,
      tried: [],
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  #right({ task, ask }: RiddleState, i: number): boolean {
    if (ask.is === "value") return ask.of[i] === task.values[task.asks];
    return ask.is === "start" ? ask.of[i] === startOf(task) : ask.of[i] === "twice";
  }
  choose(i: number) {
    const s = this.#state;
    if (s.phase === "done" || s.ask.of[i] === undefined || s.tried.includes(i)) return;
    if (!this.#right(s, i)) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    if (s.ask.is === "value") {
      const ask: RiddleAsk =
        startOf(s.task) >= 0
          ? { is: "start", of: [0, 1] }
          : { is: "both", of: shuffled(["twice", "once", "other"] as const, this.#random) };
      this.#state = { ...s, ask, phase: "ask", chosen: null, tried: [], hints: 0 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, RIDDLE_TOP),
      lately: [...this.#rung.lately, s.task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle: what was solved is over, and anything else waits as it is. */
  leave() {
    this.next();
  }
  hint() {
    const s = this.#state;
    if (s.phase === "done" || s.hints >= RIDDLE_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
}
