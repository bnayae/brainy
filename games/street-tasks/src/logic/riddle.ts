import { shuffled } from "./ladder";
import type { RiddleTask } from "./riddle-item";

/** What each of the two things is worth this time. */
export type Values = readonly [first: number, second: number];

/** What comes out of a line. */
export const sumOf = ({ lines }: RiddleTask, [p, q]: Values, i: number): number => {
  const [a, b] = lines[i] ?? [0, 0];
  return a * p + b * q;
};
/** The line that one can begin with, as there is only one thing in it. */
export const startOf = (t: RiddleTask): number => t.lines.findIndex(([a, b]) => !a || !b);

/** A number instead of what is asked for: what the other one has to be then, and which lines come out. */
export interface Tried {
  values: Values;
  sums: [number, number];
}
export function tryOut(t: RiddleTask, real: Values, guess: number): Tried {
  const other = t.asks ? 0 : 1;
  const values: [number, number] = [real[0], real[1]];
  values[t.asks] = guess;
  const both = startOf(t) ? 0 : 1;
  const line = t.lines[both];
  values[other] = (sumOf(t, real, both) - line[t.asks] * guess) / line[other];
  return { values, sums: [sumOf(t, values, 0), sumOf(t, values, 1)] };
}

/** So many that were there lately don't come again: neither the two together nor the answer alone. */
const LATELY = 6;
/** Before the first time the painted board already stands there, and its numbers are on it. */
const FIRST: Values = [12, 7];
/**
 * What the things are worth this time. Whoever remembers an answer has nothing of it: neither the numbers nor the answer
 * were there the last times. The two are never worth the same, or one wouldn't see which of them was worked out.
 */
export function valuesOf(t: RiddleTask, lately: readonly Values[], random: () => number): Values {
  if (!lately.length) return FIRST;
  const all: Values[] = [];
  for (let a = t.least[0]; a <= t.most[0]; a++)
    for (let b = t.least[1]; b <= t.most[1]; b++) if (Math.abs(a - b) > 1) all.push([a, b]);
  const old = new Set(lately.slice(-LATELY).map((v) => v[t.asks]));
  const other = t.asks ? 0 : 1;
  const last = lately.at(-1)?.[other];
  const fresh = all.filter((v) => !old.has(v[t.asks]) && v[other] !== last);
  return fresh[Math.floor(random() * fresh.length)] ?? FIRST;
}
/**
 * The right number and two others, in any order. Each of the others is what comes out of a real mistake: what the other
 * thing is worth, the difference between the two lines, and a sum that is one or ten off.
 */
export function numbersOf(t: RiddleTask, values: Values, random: () => number): number[] {
  const right = values[t.asks];
  const other = values[t.asks ? 0 : 1];
  const between = Math.abs(sumOf(t, values, 0) - sumOf(t, values, 1));
  const both = sumOf(t, values, startOf(t) ? 0 : 1);
  // The rest of the line has to be worth something too.
  const fits = (n: number) => n > 0 && n < both && n !== right && n !== other;
  const more = shuffled([between, right + 1, right - 1, right + 10, right - 10], random).filter(fits);
  return shuffled([right, other, more[0] ?? right + 2], random);
}

/** The riddle that the help works out, and how far it is. */
export interface Example {
  task: RiddleTask;
  values: Values;
  step: number;
}
/** Where one begins, what one of them is worth, the answer to that, putting it into the other line, and what is missing there. */
export const EXAMPLE_STEPS = 5;
/** What the two are worth there, if nothing else is left. */
const EASY: Values = [5, 3];
/**
 * Another riddle of the same kind, with smaller numbers. It shows the way and never the answer: no number in it is one
 * that stands on the board, that one chooses from, or that one has to find. From three on, as two is how many there are.
 */
export function exampleOf(t: RiddleTask, values: Values, of: readonly number[]): Example {
  const task = { ...t, signs: t.shows };
  const taken = new Set([...values, ...of, sumOf(t, values, 0), sumOf(t, values, 1)]);
  const all: Values[] = [];
  for (let a = 3; a < 11; a++) for (let b = 3; b < 11; b++) if (a !== b) all.push([a, b]);
  /** Everything that is written there. As small as it can be, and each number only once, so that one sees where it is from. */
  const shown = (v: Values) => [...v, sumOf(task, v, 0), sumOf(task, v, 1)];
  const size = (v: Values) => shown(v).reduce((sum, n) => sum + n, 0);
  const free = all
    .filter((v) => new Set(shown(v)).size === 4 && !shown(v).some((n) => taken.has(n)))
    .sort((v, w) => size(v) - size(w));
  return { task, values: free[0] ?? EASY, step: 0 };
}

/** value: what the thing that is asked for is worth. start: which line one begins with. */
export type RiddleAsk = { is: "value" } | { is: "start" };

export interface RiddleKept {
  lately: Values[];
}
export const riddleNothing: RiddleKept = { lately: [] };
export function riddleKeptOf(value: unknown): RiddleKept {
  const lately = (value as Partial<RiddleKept> | null)?.lately;
  const two = (v: unknown): v is Values =>
    Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n));
  return { lately: Array.isArray(lately) ? lately.filter(two).slice(-LATELY) : [] };
}
export interface RiddleState {
  task: RiddleTask;
  values: Values;
  ask: RiddleAsk;
  /** The numbers that one chooses from. */
  of: readonly number[];
  /** `unsure`: what was chosen last isn't it. */
  phase: "ask" | "unsure" | "done";
  /** The number that was tried last, as long as the board shows it. */
  guess: number | null;
  /** They know which line one begins with. */
  known: boolean;
  /** How often something else was chosen, since it began or since the help was read. */
  misses: number;
  /** The help shows the way with another riddle, and this one waits. */
  example: Example | null;
  /** Which of the circles were chosen, and aren't it. */
  tried: readonly number[];
  hints: number;
  /** How many times it was something else, in this riddle. */
  missed: number;
  solved: number;
}
export interface RiddleOptions {
  task: RiddleTask;
  kept: RiddleKept;
  keep(kept: RiddleKept): void;
  random?(): number;
}
/** Two small ones that say what to look at. Whoever wants more looks at another riddle. */
export const RIDDLE_HINTS = 2;

/**
 * The riddle on the board of the café, without anything that is seen. Whoever works it out chooses the number, and that
 * is all. Whoever chose another one shows first which line one begins with, so that nobody gets there by guessing.
 */
export class Riddle {
  readonly #o: RiddleOptions;
  readonly #random: () => number;
  #kept: RiddleKept;
  #state: RiddleState;
  /** The numbers that were tried, while the lines are asked for. */
  #wrong: readonly number[] = [];

  constructor(o: RiddleOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#kept = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): RiddleState {
    return this.#state;
  }
  #begin(solved: number): RiddleState {
    const { task } = this.#o;
    const values = valuesOf(task, this.#kept.lately, this.#random);
    this.#wrong = [];
    return {
      task,
      values,
      ask: { is: "value" },
      of: numbersOf(task, values, this.#random),
      phase: "ask",
      guess: null,
      known: false,
      misses: 0,
      example: null,
      tried: [],
      hints: 0,
      missed: 0,
      solved,
    };
  }
  choose(i: number) {
    const s = this.#state;
    if (s.phase === "done" || s.example || s.tried.includes(i)) return;
    if (s.ask.is === "start") {
      if (i !== 0 && i !== 1) return;
      this.#state =
        i === startOf(s.task)
          ? {
              ...s,
              ask: { is: "value" },
              phase: "ask",
              guess: null,
              known: true,
              tried: this.#wrong,
              hints: 0,
            }
          : { ...s, phase: "unsure", tried: [i], misses: s.misses + 1, missed: s.missed + 1 };
      return;
    }
    const guess = s.of[i];
    if (guess === undefined) return;
    if (guess !== s.values[s.task.asks]) {
      this.#wrong = [...s.tried, i];
      const [misses, missed] = [s.misses + 1, s.missed + 1];
      this.#state = s.known
        ? { ...s, phase: "unsure", guess, misses, missed, tried: this.#wrong }
        : { ...s, ask: { is: "start" }, phase: "ask", guess, misses, missed, tried: [], hints: 0 };
      return;
    }
    this.#state = { ...s, phase: "done", guess, known: true, solved: s.solved + 1 };
    this.#kept = { lately: [...this.#kept.lately, s.values].slice(-LATELY) };
    this.#o.keep(this.#kept);
  }
  /** The next time there are other numbers. What nobody finished waits as it is. */
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  hint() {
    const s = this.#state;
    if (s.phase === "done" || s.example || s.hints >= RIDDLE_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1 };
  }
  /** The help shows the way with another riddle. Whoever read it is as far as they were here. */
  learn() {
    const s = this.#state;
    if (s.phase === "done" || s.example) return;
    this.#state = { ...s, misses: 0, example: exampleOf(s.task, s.values, s.of) };
  }
  /** One step on or back. After the last one the riddle on the board is there again. */
  turn(by: 1 | -1) {
    const { example } = this.#state;
    if (!example) return;
    const step = Math.max(0, example.step + by);
    if (step < EXAMPLE_STEPS) this.#state = { ...this.#state, example: { ...example, step } };
    else this.close();
  }
  close() {
    if (this.#state.example) this.#state = { ...this.#state, example: null };
  }
}
