import { type Alike, alike, Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import { fresh, MADE } from "../draw";
import { climb, ground, pick, type Rung, rungOf } from "../ladder";

/**
 * do: one works on it. off: it was sent, and isn't what was asked. why: it is right, and one shows how one knows. unsure: a
 * reason was chosen that doesn't show it. done: before the next one. Every station in the street of fractions goes this way.
 */
export type Phase = "do" | "off" | "why" | "unsure" | "done";
/** The most hints that one question has, and how many there are about why it is so. None of them says what comes out. */
export const HINTS = 2;
const WHYS = 1;
/** After so many mistakes one is also offered an exercise that is easier. */
const HARD = 2;
/** What so many of the last ones were about isn't asked again at once. */
const ABOUT = 4;
/** An example is chosen out of so many that are drawn for it. */
const DRAWN = 40;

/** What is remembered between visits, for one station. */
export interface Kept extends Rung {
  lately: string[];
}
export const nothing: Kept = { ...ground, lately: [] };
export function keptOf(value: unknown, top: number): Kept {
  const lately = (value as Partial<Kept> | null)?.lately;
  return {
    ...rungOf(value, top),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-MADE) : [],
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
  /** At this level so many are solved before it goes on, because there are several things to get to know. */
  least?(level: number): number;
  /** What a task is about, in one word: the next one is about something that wasn't asked lately. */
  about?(task: Task): string | number | undefined;
  /** What is alike for whoever looks at an example, and how it is solved, one step after the other. */
  example: Alike<Task> & { steps(task: Task): readonly Look<Did>[] };
}
/** How a step of an example looks: as what one is in the middle of, or as what is done. */
export interface Look<Did> {
  did: Did;
  phase?: "do" | "done";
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
  /** This is an example that one looks at, and which step of it. */
  shows?: ExamplePage;
}
export interface Options<Task> {
  tasks: readonly Task[];
  /** Draws a new one of this level. Without it they are the ones that were written ahead. */
  make?(level: number, random: () => number): Task;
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
  readonly #example = new Example<State<Task, Did, Miss, Reason>>();
  /** How many examples were looked at. */
  #looked: number;

  constructor(rules: Rules<Task, Did, Miss, Reason>, o: Options<Task>) {
    this.#rules = rules;
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
    // Not every visit begins with the same example.
    this.#looked = Math.floor(this.#random() * 100);
  }
  /** What is seen now: one's own exercise, or the example. */
  get state(): State<Task, Did, Miss, Reason> {
    return this.#example.now ?? this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): State<Task, Did, Miss, Reason> {
    const { make } = this.#o;
    const { at, lately } = this.#rung;
    const next = make
      ? fresh(() => make(at, this.#random), lately)
      : pick(this.#others(), at, lately, this.#random);
    return this.#fresh(next, solved);
  }
  /** Those about something else than the last ones, or all of them when there are none. */
  #others(): readonly Task[] {
    const { tasks } = this.#o;
    const { about } = this.#rules;
    const { at } = this.#rung;
    if (!about) return tasks;
    const last = this.#rung.lately.slice(-ABOUT);
    const asked = new Set(tasks.filter((t) => last.includes(t.id)).map(about));
    const others = tasks.filter((t) => t.level === at && (about(t) === undefined || !asked.has(about(t))));
    return others.length ? others : tasks;
  }
  #fresh(task: Task, solved: number): State<Task, Did, Miss, Reason> {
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
  /** It looks as if it is still worked on, also in the middle of an example. */
  get open() {
    const { phase } = this.state;
    return phase === "do" || phase === "off";
  }
  /** One can do something with it now. */
  get free() {
    return this.open && !this.#example.on;
  }
  /** Something was done. What was wrong with it is over. */
  change(did: Did) {
    if (!this.free) return;
    this.#state = { ...this.#state, did, touched: true, phase: "do", miss: null };
  }
  /** There is something new to look at. */
  get ready() {
    return this.free && this.#state.phase === "do" && this.#state.touched;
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
    if (this.#example.on) return;
    if ((s.phase !== "why" && s.phase !== "unsure") || !s.reasons?.all[i] || s.tried.includes(i)) return;
    if (i !== s.reasons.right) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, this.#rules.levels - 1, this.#rules.least?.(this.#rung.at)),
      lately: [...this.#rung.lately, s.task.id].slice(-MADE),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle. What was solved is over, and anything else waits as it is. */
  leave() {
    this.#example.close();
    this.next();
  }
  /** There is another hint about what is asked now. */
  get more() {
    const { phase, hints } = this.#state;
    return phase !== "done" && hints < (phase === "why" || phase === "unsure" ? WHYS : HINTS);
  }
  hint() {
    const s = this.#state;
    if (!this.more || this.#example.on) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
  /** Another one of the same kind, solved step by step. What was done here waits. */
  example(way: Showing) {
    const s = this.#state;
    const { example } = this.#rules;
    if (way === "open" && s.phase === "done") return;
    show(this.#example, way, () => {
      const { tasks, make } = this.#o;
      const all = make ? this.#like(s.task, () => make(s.task.level, this.#random)) : tasks;
      const task = alike(all, s.task, example, this.#looked++);
      if (!task) return [];
      this.#state = { ...s, helped: s.helped + 1 };
      // It is known now, so it isn't what is asked next.
      this.#rung = { ...this.#rung, lately: [...this.#rung.lately, task.id].slice(-MADE) };
      const fresh = this.#fresh(task, s.solved);
      return example.steps(task).map(({ did, phase = "do" }, step, { length: of }) => ({
        ...fresh,
        did,
        phase,
        shows: { step, of },
      }));
    });
  }
  /** Some of the same kind, drawn for an example. */
  #like(task: Task, make: () => Task): Task[] {
    const { kind } = this.#rules.example;
    const all: Task[] = [];
    for (let i = 0; i < DRAWN * 30 && all.length < DRAWN; i++) {
      const one = make();
      if (kind?.(one) === kind?.(task)) all.push(one);
    }
    return all;
  }
  /** What comes out of what is seen now. Only for whoever checks that no help says it. */
  get answer() {
    return this.#rules.example.answer(this.state.task);
  }
  /** It went wrong more than once, so one may take another one. */
  get hard() {
    return this.#state.missed >= HARD && this.#state.phase !== "done";
  }
  /** Leaves this one and takes an easier one. Nothing is counted. */
  easier() {
    const { solved, task } = this.#state;
    this.#example.close();
    this.#rung = {
      at: Math.max(0, this.#rung.at - 1),
      run: 0,
      lately: [...this.#rung.lately, task.id].slice(-MADE),
    };
    this.#o.keep(this.#rung);
    this.#state = this.#begin(solved);
  }
}
