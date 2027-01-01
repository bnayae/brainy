import { climb, ground, pick, type Rung, rungOf, shuffled } from "./ladder";
import type { ShareTask } from "./share-item";

/** What one may give to every cart at once. */
export const ONES = [1, 2, 5] as const;
export const TENS = [10, 20, 30] as const;

/** A way to count all of the crates again. What it comes to is right only when none was lost. */
export interface Count {
  text: string;
  comes: number;
}
/** Times and what is left over, and the two mistakes that are made most: the rest is forgotten, or all is added up. */
export function countsOf(carts: number, each: number, left: number, random: () => number): Count[] {
  const all: Count[] = [
    { text: left ? `${carts}×${each}+${left}` : `${carts}×${each}`, comes: carts * each + left },
    left
      ? { text: `${carts}×${each}`, comes: carts * each }
      : { text: `${carts}×${each + 1}`, comes: carts * (each + 1) },
    left
      ? { text: `${carts}+${each}+${left}`, comes: carts + each + left }
      : { text: `${carts}+${each}`, comes: carts + each },
  ];
  return shuffled(all, random);
}

export interface ShareKept extends Rung {
  lately: string[];
}
export const SHARE_TOP = 4;
const LATELY = 4;
export const sharedNothing: ShareKept = { ...ground, lately: [] };
export function shareKeptOf(value: unknown): ShareKept {
  const lately = (value as Partial<ShareKept> | null)?.lately;
  return {
    ...rungOf(value, SHARE_TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}

/**
 * load: one chooses how many every cart gets now. short: there weren't enough, and the last piles are lower. why: how one
 * sees that no crate was lost. unsure: a way was chosen that doesn't come to it. done: before the next one.
 */
export type SharePhase = "load" | "short" | "why" | "unsure" | "done";
export interface ShareState {
  task: ShareTask;
  phase: SharePhase;
  /** What is given now: big crates of ten, or single ones. */
  by: "tens" | "ones";
  /** Big crates and single ones on every cart. */
  each: { tens: number; ones: number };
  /** What stands apart. */
  left: { tens: number; ones: number };
  /** How many big ones were opened just now. */
  opened: number;
  options: readonly number[];
  /** What there wasn't enough for, as long as this much is left. */
  tried: number[];
  /** What the carts got when it wasn't enough, counted in what is given now, and how many are missing. */
  short: { gave: number; carts: number[]; lacks: number } | null;
  counts: Count[];
  chosen: number | null;
  missed: number;
  hints: number;
  helped: number;
  solved: number;
}
export interface ShareOptions {
  tasks: readonly ShareTask[];
  kept: ShareKept;
  keep(kept: ShareKept): void;
  random?(): number;
}
export const SHARE_HINTS = 3;
export const totalOf = ({ tens, ones }: { tens: number; ones: number }) => tens * 10 + ones;

/** Loading the carts, the same for each, without anything that is seen. */
export class Share {
  #o: ShareOptions;
  #random: () => number;
  #rung: ShareKept;
  #state: ShareState;

  constructor(o: ShareOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): ShareState {
    return this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): ShareState {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    const { crates, tens } = task;
    return {
      task,
      phase: "load",
      by: tens ? "tens" : "ones",
      each: { tens: 0, ones: 0 },
      left: tens ? { tens: Math.floor(crates / 10), ones: crates % 10 } : { tens: 0, ones: crates },
      opened: 0,
      options: tens ? TENS : ONES,
      tried: [],
      short: null,
      counts: [],
      chosen: null,
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  /** Every cart gets the same. */
  give(i: number) {
    this.back();
    const s = this.#state;
    const gives = s.options[i];
    if (s.phase !== "load" || gives === undefined || s.tried.includes(i)) return;
    const { task, by } = s;
    const many = by === "tens" ? gives / 10 : gives;
    const have = s.left[by];
    const need = many * task.carts;
    if (need > have) {
      const carts = Array.from({ length: task.carts }, (_, k) =>
        Math.max(0, Math.min(many, have - k * many)),
      );
      this.#state = {
        ...s,
        phase: "short",
        short: { gave: many, carts, lacks: need - have },
        tried: [...s.tried, i],
        missed: s.missed + 1,
      };
      return;
    }
    const each = { ...s.each, [by]: s.each[by] + many };
    const left = { ...s.left, [by]: have - need };
    const now: ShareState = { ...s, each, left, opened: 0, tried: [], hints: 0 };
    // Too few big ones for another round: they are opened.
    if (by === "tens" && left.tens < task.carts) {
      now.by = "ones";
      now.options = ONES;
      now.opened = left.tens;
      now.left = { tens: 0, ones: totalOf(left) };
    }
    if (now.by === "ones" && now.left.ones < task.carts) {
      now.phase = "why";
      now.counts = countsOf(task.carts, totalOf(now.each), now.left.ones, this.#random);
    }
    this.#state = now;
  }
  /** What wasn't enough comes off the carts again. */
  back() {
    if (this.#state.phase === "short") this.#state = { ...this.#state, phase: "load", short: null };
  }
  explain(i: number) {
    const s = this.#state;
    const count = s.counts[i];
    if (!count || (s.phase !== "why" && s.phase !== "unsure") || s.tried.includes(i)) return;
    if (count.comes !== s.task.crates) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, SHARE_TOP),
      lately: [...this.#rung.lately, s.task.id].slice(-LATELY),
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
    if (s.phase === "done" || s.hints >= SHARE_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
  /** The most that one can give to each now. */
  get best(): number {
    const { by, left, options, task } = this.#state;
    const fits = options.filter((n) => (by === "tens" ? n / 10 : n) * task.carts <= left[by]);
    return fits.at(-1) ?? options[0] ?? 1;
  }
}
