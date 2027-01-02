import { climb, ground, LATELY, pick, type Rung, rungOf, shuffled } from "./ladder";
import { FIZZ, GREY, type Metal, PAIRS, type TableTask, type Why } from "./table-item";

export interface TableKept extends Rung {
  lately: string[];
}
/** At the last level anything may come that was there before. */
export const TABLE_TOP = 7;
/** More than so many parts too much don't go in. */
const FULL = 6;
export const tableNothing: TableKept = { ...ground, lately: [] };
export function tableKeptOf(value: unknown): TableKept {
  const lately = (value as Partial<TableKept> | null)?.lately;
  return {
    ...rungOf(value, TABLE_TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}

/** What one can choose: a part of something, a number, a metal, one of two ways, or the first, second or third answer to why. */
export type Option =
  | { kind: "add"; add: "acid" | "base" }
  | { kind: "number"; n: number }
  | { kind: "metal"; metal: Metal }
  | { kind: "way"; way: string }
  | { kind: "why"; of: Why; answer: number };

/** ask: one chooses. off: it was chosen and isn't it, and one sees why. why: how is that so? done: before the next one. */
export type TablePhase = "ask" | "off" | "why" | "done";
export interface TableState {
  task: TableTask;
  phase: TablePhase;
  options: readonly Option[];
  /** What stands on the left and on the right, where there are two: a way, or a metal. */
  sides: readonly string[];
  /** Parts of acid that are left in the bowl, or below 0 of base. At 0 it is neither. */
  left: number;
  /** How many met so far, each acid with one base, and became water and salt. */
  met: number;
  /** One has seen what happens: the metals are in the acid, the foam came up, the silver grew. */
  ran: boolean;
  /** What was chosen and isn't it. */
  tried: readonly number[];
  chosen: number | null;
  missed: number;
  hints: number;
  helped: number;
  solved: number;
}
export interface TableOptions {
  tasks: readonly TableTask[];
  kept: TableKept;
  keep(kept: TableKept): void;
  random?(): number;
}
export const TABLE_HINTS = 2;

/** What is asked about it afterwards, if anything is. */
export function whyOf(task: TableTask): Why | null {
  switch (task.ask) {
    case "drops":
      return "left";
    case "metals":
      return "gas";
    case "foam":
    case "silver":
      return task.why;
    default:
      return null;
  }
}
const sign = (n: number) => (n > 0 ? 1 : n < 0 ? -1 : 0);
/** How many parts it takes, or how many there were. */
export const answerOf = (t: TableTask) =>
  t.ask === "count" ? Math.abs(t.bowl) : t.ask === "before" ? t.base - t.acid : 0;

function numbers(t: TableTask, random: () => number): number[] {
  const right = answerOf(t);
  // What one gets who adds, or who forgets the second step, is always among them.
  const near =
    t.ask === "before"
      ? [t.base, t.base + t.acid, t.acid, right + 1, right - 1, right + 2]
      : shuffled([right - 1, right + 1, right + 2], random);
  const all = new Set([right]);
  for (const n of near) if (n > 0 && all.size < 4) all.add(n);
  for (let n = right + 3; all.size < 4; n++) all.add(n);
  return [...all].sort((a, b) => a - b);
}
function optionsOf(t: TableTask, random: () => number): Option[] {
  switch (t.ask) {
    case "drops":
      return [
        { kind: "add", add: "acid" },
        { kind: "add", add: "base" },
      ];
    case "count":
    case "before":
      return numbers(t, random).map((n) => ({ kind: "number", n }));
    case "metals":
      return t.metals.map((metal) => ({ kind: "metal", metal }));
    case "unknown":
      return GREY.map((metal) => ({ kind: "metal", metal }));
    case "foam":
      return shuffled(PAIRS[t.pair], random).map((way) => ({ kind: "way", way }));
    case "silver":
      return shuffled(["Cu", "Au"] as const, random).map((metal) => ({ kind: "metal", metal }));
  }
}
function isRight(t: TableTask, o: Option): boolean {
  if (o.kind === "why") return o.answer === 0;
  if (o.kind === "number") return o.n === answerOf(t);
  if (o.kind === "way") return t.ask === "foam" && PAIRS[t.pair][0] === o.way;
  if (o.kind !== "metal") return false;
  if (t.ask === "unknown") return o.metal === t.metal;
  if (t.ask === "silver") return o.metal === "Cu";
  if (t.ask !== "metals") return false;
  return t.want === "none"
    ? FIZZ[o.metal] === 0
    : FIZZ[o.metal] === Math.max(...t.metals.map((m) => FIZZ[m]));
}

/** The table of experiments, without anything that is seen. */
export class Table {
  #o: TableOptions;
  #random: () => number;
  #rung: TableKept;
  #state: TableState;

  constructor(o: TableOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): TableState {
    return this.#state;
  }
  #begin(solved: number): TableState {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    const options = optionsOf(task, this.#random);
    return {
      task,
      phase: "ask",
      options,
      sides: options.flatMap((o) => (o.kind === "way" ? [o.way] : o.kind === "metal" ? [o.metal] : [])),
      left: "bowl" in task ? task.bowl : 0,
      met: 0,
      ran: false,
      tried: [],
      chosen: null,
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  /** Whether it can be chosen now. */
  open(i: number): boolean {
    const { phase, options, tried } = this.#state;
    return phase !== "done" && !!options[i] && !tried.includes(i);
  }
  choose(i: number) {
    this.back();
    const s = this.#state;
    const o = s.options[i];
    if (!o || !this.open(i)) return;
    if (o.kind === "add") return this.#add(i, o.add === "acid" ? 1 : -1);
    const right = isRight(s.task, o);
    if (o.kind === "why") {
      if (right) this.#ends(i);
      else this.#state = { ...s, chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    const now: TableState = { ...s, chosen: i, ran: true };
    if (s.task.ask === "count" && o.kind === "number") {
      const { bowl } = s.task;
      now.left = bowl - sign(bowl) * o.n;
      now.met = Math.min(Math.abs(bowl), o.n);
    }
    this.#state = now;
    if (right) this.#seen(i);
    else this.#state = { ...now, phase: "off", tried: [...s.tried, i], missed: s.missed + 1 };
  }
  /** One part goes into the bowl. It meets one of the other kind, or there is even more of its own. */
  #add(i: number, way: 1 | -1) {
    const s = this.#state;
    const left = s.left + way;
    const met = s.met + (sign(s.left) === -way ? 1 : 0);
    if (Math.abs(left) > Math.abs(s.left)) {
      // The other one is always open, so there is a way on.
      const tried = Math.abs(left) >= FULL ? [i] : [];
      this.#state = { ...s, left, met, chosen: i, phase: "off", tried, missed: s.missed + 1 };
      return;
    }
    this.#state = { ...s, left, met, chosen: i, tried: [] };
    if (!left) this.#seen(i);
  }
  /** It went well. Either one is asked why, or that was it. */
  #seen(i: number) {
    const s = this.#state;
    const of = whyOf(s.task);
    if (!of) return this.#ends(i);
    const options = shuffled([0, 1, 2], this.#random).map((answer): Option => ({ kind: "why", of, answer }));
    this.#state = { ...s, phase: "why", options, tried: [], chosen: null, hints: 0 };
  }
  #ends(i: number) {
    const s = this.#state;
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, TABLE_TOP),
      lately: [...this.#rung.lately, s.task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  /** What wasn't it was seen, and one chooses again. The bowl is as it was before. */
  back() {
    const s = this.#state;
    if (s.phase !== "off") return;
    const again = s.task.ask === "count" ? { left: s.task.bowl, met: 0 } : {};
    this.#state = { ...s, ...again, phase: "ask" };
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
    if (s.phase === "done" || s.hints >= TABLE_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
}
