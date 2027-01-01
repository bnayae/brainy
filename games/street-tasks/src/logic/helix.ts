import { fitOf, HALVES, type Half, type HelixTask, KINDS, otherSide, sideOf } from "./helix-item";
import { climb, ground, pick, type Rung, rungOf, shuffled } from "./ladder";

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
const LATELY = 3;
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
}
export interface HelixOptions {
  tasks: readonly HelixTask[];
  kept: HelixKept;
  keep(kept: HelixKept): void;
  random?(): number;
}
export const HELIX_HINTS = 3;
/** So many steps are asked about when a side is gone. */
export const GONE = 3;

/** The ladder whose steps are pairs, without anything that is seen. */
export class Helix {
  #o: HelixOptions;
  #random: () => number;
  #rung: HelixKept;
  #state: HelixState;

  constructor(o: HelixOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): HelixState {
    return this.#state;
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
    this.back();
    this.next();
  }
  hint() {
    const s = this.#state;
    if (s.phase === "done" || s.hints >= HELIX_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
}
