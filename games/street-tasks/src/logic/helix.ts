import { Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import { fitOf, HALVES, type Half, type HelixTask, KINDS, otherSide, sideOf } from "./helix-item";
import { climb, ground, LATELY, pick, type Rung, rungOf, shuffled } from "./ladder";

/** Why two halves don't close: both are long, both are short, or their teeth aren't as many. */
export type Clash = "long" | "short" | "teeth";
export function clashOf(a: Half, b: Half): Clash | null {
  const [p, q] = [HALVES[a], HALVES[b]];
  if (p.long === q.long) return p.long ? "long" : "short";
  return p.teeth === q.teeth ? null : "teeth";
}

/** Three sides to choose from: the one that fits, the same side again, and one with a single step that doesn't fit. */
export function sidesOf(strand: readonly Half[], random: () => number): Half[][] {
  const fits = strand.map(fitOf);
  const at = Math.floor(random() * strand.length);
  const almost = fits.map((half, i) => {
    if (i !== at) return half;
    // As long as the right one, with other teeth: that is seen only by looking closely.
    return KINDS.find((k) => k !== half && HALVES[k].long === HALVES[half].long) ?? half;
  });
  return shuffled([fits, [...strand], almost], random);
}

export interface HelixKept extends Rung {
  lately: string[];
}
export const HELIX_TOP = 4;
export const helixNothing: HelixKept = { ...ground, lately: [] };
export function helixKeptOf(value: unknown): HelixKept {
  const lately = (value as Partial<HelixKept> | null)?.lately;
  return {
    ...rungOf(value, HELIX_TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}

/**
 * fill: the next step waits for its half. off: a half was sent that doesn't close it. why: one side is gone, and it is
 * known from the other. find: which step has changed. unsure: what was chosen isn't it. done: before the next one.
 */
export type HelixPhase = "fill" | "off" | "why" | "find" | "unsure" | "done";
export interface HelixState {
  task: HelixTask;
  phase: HelixPhase;
  /** From top to bottom. Null: that half is missing. */
  left: Half[];
  right: (Half | null)[];
  /** The step that waits. */
  at: number;
  off: { half: Half; why: Clash } | null;
  /** The sides that one chooses from, and how much of the ladder is asked about, from its end. */
  sides: Half[][];
  tried: number[];
  chosen: number | null;
  missed: number;
  hints: number;
  helped: number;
  solved: number;
  /** This is another ladder that one looks at, and which step of it. */
  shows?: ExamplePage;
}
export interface HelixOptions {
  tasks: readonly HelixTask[];
  kept: HelixKept;
  keep(kept: HelixKept): void;
  random?(): number;
}
export const HELIX_HINTS = 2;
/** After so many mistakes one is also offered an easier one. */
export const HELIX_HARD = 2;
/** So many steps are asked about when a side is gone. */
export const GONE = 3;

/** The ladder whose steps are pairs, without anything that is seen. */
export class Helix {
  #o: HelixOptions;
  #random: () => number;
  #rung: HelixKept;
  #state: HelixState;
  readonly #example = new Example<HelixState>();
  #looked: number;

  constructor(o: HelixOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
    // Not every visit begins with the same example.
    this.#looked = Math.floor(this.#random() * 100);
  }
  /** What is seen now: one's own ladder, or the example. */
  get state(): HelixState {
    return this.#example.now ?? this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): HelixState {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    const left = sideOf(task.strand);
    const from = task.ask === "fill" ? left.length - task.open : left.length;
    return {
      task,
      phase: task.ask === "fill" ? "fill" : "find",
      left,
      right: otherSide(task.strand).map((half, i) => (i < from ? half : null)),
      at: from,
      off: null,
      sides: [],
      tried: [],
      chosen: null,
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  /** A half goes up to the step that waits. */
  send(i: number) {
    if (this.#example.on) return;
    this.back();
    const s = this.#state;
    const half = KINDS[i];
    const other = s.left[s.at];
    if (s.phase !== "fill" || !half || !other || s.tried.includes(i)) return;
    const why = clashOf(other, half);
    if (why) {
      this.#state = {
        ...s,
        phase: "off",
        off: { half, why },
        tried: [...s.tried, i],
        missed: s.missed + 1,
      };
      return;
    }
    const right = s.right.map((r, k) => (k === s.at ? half : r));
    const at = s.at + 1;
    const now: HelixState = { ...s, right, at, tried: [], hints: 0 };
    if (at === s.left.length) {
      now.phase = "why";
      now.sides = sidesOf(s.left.slice(-GONE), this.#random);
    }
    this.#state = now;
  }
  /** What didn't close comes down again. */
  back() {
    if (this.#state.phase === "off") this.#state = { ...this.#state, phase: "fill", off: null };
  }
  /** The side that was there, or the step that has changed. */
  choose(i: number) {
    const s = this.#state;
    const { task } = s;
    if (this.#example.on) return;
    if (!["why", "find", "unsure"].includes(s.phase) || s.tried.includes(i)) return;
    const side = s.sides[i];
    const right =
      task.ask === "changed"
        ? task.strand[i] !== undefined && task.strand[i] !== task.now[i]
        : side?.join() === s.left.slice(-GONE).map(fitOf).join();
    if (task.ask === "changed" ? i >= task.strand.length : !side) return;
    if (!right) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, HELIX_TOP),
      lately: [...this.#rung.lately, task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle: what was solved is over, and anything else waits as it is. */
  leave() {
    this.#example.close();
    this.back();
    this.next();
  }
  hint() {
    const s = this.#state;
    if (!this.more || this.#example.on) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
  get more() {
    return this.#state.phase !== "done" && this.#state.hints < HELIX_HINTS;
  }
  get hard() {
    return this.#state.phase !== "done" && this.#state.missed >= HELIX_HARD;
  }
  /** Another ladder of the same kind, step by step. What was done here waits. */
  example(way: Showing) {
    if (way === "open") this.back();
    const s = this.#state;
    if (way === "open" && s.phase === "done") return;
    show(this.#example, way, () => {
      const all = likeOf(s, this.#o.tasks);
      const steps = all[this.#looked++ % all.length] ?? [];
      if (steps.length) this.#state = { ...s, helped: s.helped + 1 };
      return steps.map((one, step, { length: of }) => ({ ...one, shows: { step, of } }));
    });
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
/** Whether the two are halves of the same pair, so that one of them would tell of the other. */
const akin = (a: Half | undefined, b: Half | undefined) => !!a && !!b && (a === b || fitOf(a) === b);
/** Other ladders to look at, each in three steps: where nothing of it is what is asked now. */
export function likeOf(s: HelixState, tasks: readonly HelixTask[]): HelixState[][] {
  const base = {
    off: null,
    sides: [],
    tried: [],
    chosen: null,
    missed: 0,
    hints: 0,
    helped: 0,
    solved: s.solved,
  };
  const own = s.task;
  if (own.ask === "changed") {
    const at = (t: HelixTask) =>
      t.ask === "changed" ? [...t.strand].findIndex((h, i) => h !== t.now[i]) : -1;
    return tasks
      .filter((t) => t.ask === "changed" && at(t) !== at(own))
      .map((task) =>
        (["find", "find", "done"] as const).map((phase) => ({
          ...base,
          task,
          phase,
          left: sideOf(task.strand),
          right: otherSide(task.strand),
          at: task.strand.length,
          chosen: phase === "done" ? at(task) : null,
        })),
      );
  }
  const gone = s.phase !== "fill" && s.phase !== "off";
  const mine = gone ? s.left.at(-GONE) : s.left[s.at];
  return tasks.flatMap((task) => {
    if (task.ask !== "fill" || task.id === own.id) return [];
    const left = sideOf(task.strand);
    const at = gone
      ? left.length - GONE
      : left.findIndex((h, i) => i >= left.length - task.open && !akin(h, mine));
    if (at < 0 || akin(left[at], mine)) return [];
    const upTo = (n: number) => otherSide(task.strand).map((h, i) => (i < n ? h : null));
    const ends = [at, at + (gone ? 1 : 0), gone ? left.length : at + 1];
    return [
      ends.map(
        (n): HelixState => ({
          ...base,
          task,
          phase: gone ? "why" : "fill",
          left,
          right: upTo(n).map((h, i) => (gone && i < at ? null : h)),
          at,
        }),
      ),
    ];
  });
}
