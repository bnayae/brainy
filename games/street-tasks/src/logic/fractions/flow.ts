import { climb, ground, pick, type Rung, rungOf } from "../ladder";

/**
 * do: one works on it. off: it was sent, and isn't what was asked. why: it is right, and one shows how one knows. unsure: a
 * reason was chosen that doesn't show it. done: before the next one. Every station in the street of fractions goes this way.
 */
export type Phase = "do" | "off" | "why" | "unsure" | "done";
/** The most hints that one question has. */
export const HINTS = 3;
const LATELY = 4;

/** What is remembered between visits, for one station. */
export interface Kept extends Rung {
  lately: string[];
}
export const nothing: Kept = { ...ground, lately: [] };
export function keptOf(value: unknown, top: number): Kept {
  const lately = (value as Partial<Kept> | null)?.lately;
  return {
    ...rungOf(value, top),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}

/** Three reasons, and one of them shows why it is so. */
export interface Reasons<Reason> {
  all: readonly Reason[];
  right: number;
}
/** What one station is about. */
export interface Rules<Task, Did, Miss, Reason> {
  /** How many levels there are. */
  levels: number;
  /** How it looks when it begins. */
  fresh(task: Task): Did;
  /** What is wrong with it, or null. */
  check(task: Task, did: Did): Miss | null;
  /** `random` puts them in another order each time. */
  reasons(task: Task, random: () => number): Reasons<Reason>;
}
export interface State<Task, Did, Miss, Reason> {
  task: Task;
  phase: Phase;
  did: Did;
  /** Something was changed since it began, or since it was sent. */
  touched: boolean;
  miss: Miss | null;
  reasons: Reasons<Reason> | null;
  /** The reasons that were chosen and don't show it, and the last one that was chosen. */
  tried: number[];
  chosen: number | null;
  missed: number;
  /** How much help was given on what is asked now, and in all of this task. */
  hints: number;
  helped: number;
  /** How many were solved since one came. */
  solved: number;
}
export interface Options<Task> {
  tasks: readonly Task[];
  kept: Kept;
  keep(kept: Kept): void;
  random?(): number;
}

/** One station without anything that is seen. */
export class Flow<Task extends { id: string; level: number }, Did, Miss, Reason> {
  readonly #rules: Rules<Task, Did, Miss, Reason>;
  readonly #o: Options<Task>;
  readonly #random: () => number;
  #rung: Kept;
  #state: State<Task, Did, Miss, Reason>;

  constructor(rules: Rules<Task, Did, Miss, Reason>, o: Options<Task>) {
    this.#rules = rules;
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state() {
    return this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): State<Task, Did, Miss, Reason> {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    return {
      task,
      phase: "do",
      did: this.#rules.fresh(task),
      touched: false,
      miss: null,
      reasons: null,
      tried: [],
      chosen: null,
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  /** It is still worked on. */
  get open() {
    return this.#state.phase === "do" || this.#state.phase === "off";
  }
  /** Something was done. What was wrong with it is over. */
  change(did: Did) {
    if (!this.open) return;
    this.#state = { ...this.#state, did, touched: true, phase: "do", miss: null };
  }
  /** There is something new to look at. */
  get ready() {
    return this.#state.phase === "do" && this.#state.touched;
  }
  send() {
    const s = this.#state;
    if (!this.ready) return;
    const miss = this.#rules.check(s.task, s.did);
    this.#state =
      miss !== null
        ? { ...s, phase: "off", miss, touched: false, missed: s.missed + 1 }
        : { ...s, phase: "why", hints: 0, reasons: this.#rules.reasons(s.task, this.#random) };
  }
  /** One of the reasons is chosen. */
  explain(i: number) {
    const s = this.#state;
    if ((s.phase !== "why" && s.phase !== "unsure") || !s.reasons?.all[i] || s.tried.includes(i)) return;
    if (i !== s.reasons.right) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, this.#rules.levels - 1),
      lately: [...this.#rung.lately, s.task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle. What was solved is over, and anything else waits as it is. */
  leave() {
    this.next();
  }
  hint() {
    const s = this.#state;
    if (s.phase === "done" || s.hints >= HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
}
