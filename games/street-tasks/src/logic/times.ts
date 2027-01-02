import { alike, Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import { climb, ground, LATELY, pick, type Rung, rungOf, shuffled } from "./ladder";
import { homes, SIDE, type TimesTask } from "./times-item";

/** A rectangle of windows, from the lowest floor and from the first column. */
export interface Lit {
  floors: number;
  columns: number;
}
export const count = ({ floors, columns }: Lit) => floors * columns;

/** What is wrong with a rectangle: whole floors or columns too many, or missing. `by` is how many windows that is. */
export interface Off {
  by: number;
  /** The same as so many whole ones, when it is. */
  whole?: { of: "floors" | "columns"; many: number };
}
export function offBy(lit: Lit, windows: number): Off {
  const by = count(lit) - windows;
  const whole = (["columns", "floors"] as const)
    .map((of) => ({ of, many: by / (of === "columns" ? lit.floors : lit.columns) }))
    .filter(({ of, many }) => Number.isInteger(many) && lit[of] - many >= 1 && lit[of] - many <= SIDE)
    .sort((a, b) => Math.abs(a.many) - Math.abs(b.many))[0];
  return whole ? { by, whole } : { by };
}

/** A way to get to the number from one that is known: a rectangle, and so many windows more or less. */
export interface Way {
  base: Lit;
  more: number;
  /** Where these go: another floor over it, or another column beside it. */
  along: "floor" | "column";
  /** What it comes to. */
  comes: number;
}
/**
 * Three ways, and exactly one of them works: one floor or one column away from what was lit. In the other two a floor and
 * a column were mixed up, which is the mistake that is made most. Where both are as long, one window went missing.
 */
export function waysTo({ floors, columns }: Lit, random: () => number = Math.random): Way[] {
  const way = (r: number, c: number, more: number, along: Way["along"]): Way | null =>
    r >= 1 && c >= 1 && r <= SIDE && c <= SIDE && more
      ? { base: { floors: r, columns: c }, more, along, comes: r * c + more }
      : null;
  const there = (all: (Way | null)[]) =>
    shuffled(
      all.filter((w) => w !== null),
      random,
    );
  const right = there([
    way(floors - 1, columns, columns, "floor"),
    way(floors, columns - 1, floors, "column"),
    way(floors + 1, columns, -columns, "floor"),
    way(floors, columns + 1, -floors, "column"),
  ])[0];
  const [floor, column] = floors === columns ? [columns - 1, floors - 1] : [floors, columns];
  const wrong = there([
    way(floors - 1, columns, floor, "floor"),
    way(floors, columns - 1, column, "column"),
    way(floors + 1, columns, -floor, "floor"),
    way(floors, columns + 1, -column, "column"),
  ]).slice(0, 2);
  return shuffled(right ? [right, ...wrong] : wrong, random);
}

/** What is remembered between visits. */
export interface Kept extends Rung {
  lately: string[];
}
export function keptOf(value: unknown): Kept {
  const lately = (value as Partial<Kept> | null)?.lately;
  return {
    ...rungOf(value, TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}
export const nothing: Kept = { ...ground, lately: [] };
export const TOP = 4;
/** The most hints that one task has. */
export const HINTS = 2;
const WHYS = 1;
/** After so many mistakes an easier one is offered too. */
const HARD = 2;

/**
 * walk: on the board, where every step is another rectangle. off: it was sent to the house, and isn't what was asked. why:
 * how it is known. unsure: a way was chosen that doesn't come to it. done: before the next one.
 */
export type Phase = "walk" | "off" | "why" | "unsure" | "done";
export interface State {
  task: TimesTask;
  phase: Phase;
  /** What lies under the feet, from the corner of the board to them. Null: nobody is on it. */
  under: Lit | null;
  /** What the house shows. */
  house: Lit | null;
  off: Off | null;
  /** The places of the number that were found, when all of them are looked for. */
  found: Lit[];
  ways: Way[];
  /** The ways that were chosen and don't work, and the one that does. */
  tried: number[];
  chosen: number | null;
  missed: number;
  /** How much help was given on what is asked now, and whether any was given in this task. */
  hints: number;
  helped: number;
  /** How many were solved since one came. */
  solved: number;
  /** This is an example that one looks at, and which step of it. */
  shows?: ExamplePage;
}
export interface Options {
  tasks: readonly TimesTask[];
  kept: Kept;
  keep(kept: Kept): void;
  random?(): number;
}

/** All the places of a number, each one beside the one that it becomes when floors and columns change places. */
const pairs = (windows: number): Lit[] =>
  homes(windows)
    .filter(([r, c]) => r <= c)
    .flatMap(([r, c]) => [
      { floors: r, columns: c },
      ...(r < c && c <= SIDE ? [{ floors: c, columns: r }] : []),
    ]);
/** What comes out: a width, where the floors are given, and otherwise every rectangle of this number. */
const answer = ({ ask, windows, floors }: TimesTask) =>
  ask === "floors" && floors ? `${windows / floors}` : `${windows}`;
/** What the house shows in each step of an example. */
function steps(task: TimesTask): Pick<State, "house" | "found">[] {
  if (task.ask === "everywhere") {
    const all = pairs(task.windows);
    return [
      { house: null, found: [] },
      { house: all[0] ?? null, found: all.slice(0, 1) },
      { house: all[1] ?? null, found: all.slice(0, 2) },
      { house: all.at(-1) ?? null, found: all },
    ];
  }
  const { from, to } = nearTo(task, []);
  return [null, from, to, to].map((house) => ({ house, found: [] }));
}
/** A rectangle that is easy to know and close to the one that is looked for, and that one. */
export function nearTo(task: TimesTask, found: readonly Lit[]): { from: Lit; to: Lit } {
  const left = homes(task.windows).filter(([r, c]) => !found.some((f) => f.floors === r && f.columns === c));
  const all = left.filter(([r]) => !task.floors || r === task.floors);
  // The squarest one is the easiest to see.
  const [floors, columns] = all.sort(([a, b], [c, d]) => Math.abs(a - b) - Math.abs(c - d))[0] ?? [1, 1];
  const known = [10, 5, 2, 1].find((k) => k < columns) ?? 1;
  return { from: { floors, columns: known }, to: { floors, columns } };
}

/** The house that one lights by walking, without anything that is seen. */
export class Times {
  #o: Options;
  #random: () => number;
  #rung: Kept;
  #state: State;
  readonly #example = new Example<State>();
  #looked: number;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
    // Not every visit begins with the same example.
    this.#looked = Math.floor(this.#random() * 100);
  }
  /** What is seen now: one's own, or the example. */
  get state(): State {
    return this.#example.now ?? this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): State {
    return this.#fresh(pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random), solved);
  }
  #fresh(task: TimesTask, solved: number): State {
    return {
      task,
      phase: "walk",
      under: null,
      house: null,
      off: null,
      found: [],
      ways: [],
      tried: [],
      chosen: null,
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  /** Somebody stands on a stone of the board, or on none of them. */
  step(at: Lit | null) {
    const s = this.#state;
    if (this.#example.on || (s.phase !== "walk" && s.phase !== "off")) return;
    const under = at && s.task.floors ? { ...at, floors: s.task.floors } : at;
    if (under?.floors === s.under?.floors && under?.columns === s.under?.columns) return;
    // Once something was sent there the house goes along, so that one step back is seen to put a column out.
    const house = s.phase === "off" || s.off ? (under ?? s.house) : s.house;
    this.#state = {
      ...s,
      under,
      phase: under ? "walk" : s.phase,
      house,
      off: s.off && house ? offBy(house, s.task.windows) : s.off,
    };
  }
  /** What is under the feet can be sent to the house. */
  get ready() {
    const { phase, under, found, off, house } = this.#state;
    if (this.#example.on || !under || (phase !== "walk" && phase !== "off")) return false;
    if (phase === "off" && off && house && count(house) === count(under)) return false;
    return !found.some((f) => f.floors === under.floors && f.columns === under.columns);
  }
  /** Sends it there. */
  light() {
    const s = this.#state;
    if (!this.ready || !s.under) return;
    const { under, task } = s;
    if (count(under) !== task.windows) {
      const off = offBy(under, task.windows);
      this.#state = { ...s, phase: "off", house: under, off, missed: s.missed + 1 };
      return;
    }
    if (task.ask === "everywhere") {
      const found = [...s.found, under];
      const all = found.length === homes(task.windows).length;
      this.#state = { ...s, house: under, off: null, found, hints: 0, phase: all ? "done" : "walk" };
      if (all) this.#climb();
      return;
    }
    this.#state = {
      ...s,
      phase: "why",
      house: under,
      off: null,
      hints: 0,
      ways: waysTo(under, this.#random),
    };
  }
  /** One of the ways is chosen. */
  explain(i: number) {
    const s = this.#state;
    const way = s.ways[i];
    if (this.#example.on || !way || (s.phase !== "why" && s.phase !== "unsure") || s.tried.includes(i))
      return;
    if (way.comes !== s.task.windows) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i };
    this.#climb();
  }
  #climb() {
    const { missed, helped, task } = this.#state;
    this.#state = { ...this.#state, solved: this.#state.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, missed, helped, TOP),
      lately: [...this.#rung.lately, task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle. What was solved is over, and anything else waits as it is. */
  leave() {
    this.#example.close();
    const { phase } = this.#state;
    if (phase === "done") this.next();
    else if (phase === "off" || phase === "walk") this.step(null);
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
  /** Another number, lit step by step. What was done here waits. */
  example(way: Showing) {
    const s = this.#state;
    if (way === "open" && s.phase === "done") return;
    show(this.#example, way, () => {
      const how = {
        kind: (t: TimesTask) => t.ask,
        answer,
        tells: (t: TimesTask) => [answer(t)],
        size: (t: TimesTask) => t.windows,
      };
      const task = alike(this.#o.tasks, s.task, how, this.#looked++);
      if (!task) return [];
      this.#state = { ...s, helped: s.helped + 1 };
      this.#rung = { ...this.#rung, lately: [...this.#rung.lately, task.id].slice(-LATELY) };
      const fresh = this.#fresh(task, s.solved);
      return steps(task).map((look, step, { length: of }) => ({
        ...fresh,
        ...look,
        phase: "done" as const,
        shows: { step, of },
      }));
    });
  }
  /** What comes out of what is seen now. Only for whoever checks that no help says it. */
  get answer() {
    return answer(this.state.task);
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
      lately: [...this.#rung.lately, task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
    this.#state = this.#begin(solved);
  }
}
