import { Example, type Showing, show } from "@brainy/game-sdk";

/** The chisels of whoever cuts paper: each leaves the form of its own edge. */
export const tools = ["ring", "gouge", "flat", "corner"] as const;
export type Tool = (typeof tools)[number];
/** What is cut out of a sheet: with which chisel, and how many blows it takes to go all round. */
export const forms = {
  circle: { tool: "ring", blows: 1 },
  leaf: { tool: "gouge", blows: 2 },
  star: { tool: "gouge", blows: 4 },
  triangle: { tool: "flat", blows: 3 },
  diamond: { tool: "corner", blows: 2 },
} as const satisfies Record<string, { tool: Tool; blows: number }>;
export type Form = keyof typeof forms;
/** Chisels that could make a form in another way too. They aren't offered beside it, so that one answer is right. */
const also: Partial<Record<Form, readonly Tool[]>> = { circle: ["gouge"], diamond: ["flat"] };
const all = Object.keys(forms) as Form[];

/** So many sheets lie on each other. One blow goes through them all. */
export const SHEETS = 50;
const counts = ["blows-1", "blows-2", "blows-3", "blows-4"] as const;
const piles = ["sheets-1", "sheets-10", "sheets-50"] as const;
export type PaperAnswer = Tool | (typeof counts)[number] | (typeof piles)[number];
const many = (a: PaperAnswer) => Number(a.split("-")[1]);

/** `chisels`: what each of them leaves. `side`: how the sheets look from the side. `feast`: for which days it is made. */
export type PaperPoint = "chisels" | "side" | "feast";
/** One guesses, looks at what the blows make, and reads what was seen (`saw`) or why it is so (`right`). */
export type PaperPhase = "guess" | "cuts" | "saw" | "right" | "over";
export interface PaperTask {
  /** The one that one finds a chisel for, and the one whose blows one counts. */
  forms: readonly [Form, Form];
  tools: readonly Tool[];
  blows: readonly PaperAnswer[];
  /** From 0 to 4: the colour that lies on top. */
  colour: number;
  /** From 0 to 7: where the form is missing. */
  spot: number;
}
export interface PaperState {
  task: PaperTask;
  /** 0: which chisel. 1: how many blows. 2: how many sheets it went through. */
  round: 0 | 1 | 2;
  phase: PaperPhase;
  chosen: PaperAnswer | null;
  /** What was chosen before in this round and isn't it. */
  tried: readonly PaperAnswer[];
  point: PaperPoint | null;
  seen: readonly PaperPoint[];
  hints: number;
  wrong: number;
  right: number;
}
export interface PaperKept {
  forms: readonly [Form, Form];
  colour: number;
  spot: number;
  round: number;
}
const HINTS = 2;
/** Seconds: until the chisel stands on the paper, for one blow, and until one has seen what came of it. */
export const BLOW = { begins: 0.9, each: 0.62, ends: 1.1 } as const;
/** And so long the sheets fly up to their strings. */
export const OPENS = 4.2;

function mixed<A>(list: readonly A[], random: () => number): A[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [out[i], out[k]] = [out[k] as A, out[i] as A];
  }
  return out;
}
const whole = (random: () => number, n: number) => Math.min(n - 1, Math.floor(random() * n));

function taskOf(two: readonly [Form, Form], colour: number, spot: number, random: () => number): PaperTask {
  const [one, next] = two;
  const { tool } = forms[one];
  const others = tools.filter((t) => t !== tool && !also[one]?.includes(t));
  const is = forms[next].blows;
  const near = counts.filter((_, i) => i + 1 !== is);
  return {
    forms: two,
    colour,
    spot,
    tools: mixed([tool, ...mixed(others, random).slice(0, 2)], random),
    // In the order of the numbers, and never at the same place.
    blows: [counts[is - 1] as PaperAnswer, ...mixed(near, random).slice(0, 2)].sort(
      (a, b) => many(a) - many(b),
    ),
  };
}
/** The first time a leaf, where it is easy to see that its sides are bent, and afterwards any form. */
export function paperTask(random: () => number, first = false): PaperTask {
  const one = first ? "leaf" : (mixed(all, random)[0] as Form);
  // Another chisel than before, and one that has to strike more than once.
  const next = mixed(
    all.filter((f) => forms[f].tool !== forms[one].tool && forms[f].blows > 1),
    random,
  )[0] as Form;
  return taskOf([one, next], whole(random, 5), whole(random, 8), random);
}

/** The yard of whoever cuts paper in Mexico, without anything that is seen. */
export class Paper {
  #state: PaperState;
  #gone = 0;
  readonly #random: () => number;
  onChange: () => void = () => {};
  /** The steps of an example: a square, which is asked of nobody. */
  readonly example = new Example<number>();

  constructor(random: () => number, first = false, kept?: unknown) {
    this.#random = random;
    this.#state = this.#begin(paperTask(random, first));
    this.#again(kept);
  }
  #begin(task: PaperTask): PaperState {
    return {
      task,
      round: 0,
      phase: "guess",
      chosen: null,
      tried: [],
      point: null,
      seen: [],
      hints: 0,
      wrong: 0,
      right: 0,
    };
  }
  /** What one finds again after the app was closed: the same paper, and the same question. */
  #again(kept: unknown) {
    if (typeof kept !== "object" || !kept) return;
    const { forms: two, colour, spot, round } = kept as Partial<PaperKept>;
    const is = (n: unknown, most: number): n is number =>
      Number.isInteger(n) && Number(n) >= 0 && Number(n) < most;
    if (!Array.isArray(two) || two.length !== 2 || !two.every((f) => all.includes(f))) return;
    const [one, next] = two as [Form, Form];
    if (forms[one].tool === forms[next].tool || forms[next].blows < 2) return;
    if (!is(colour, 5) || !is(spot, 8) || !is(round, 3)) return;
    const task = taskOf([one, next], colour, spot, this.#random);
    this.#state = { ...this.#begin(task), round: round as PaperState["round"] };
  }
  get state() {
    return this.#state;
  }
  get keeps(): PaperKept {
    const { task, round } = this.#state;
    return { forms: task.forms, colour: task.colour, spot: task.spot, round };
  }
  #set(s: Partial<PaperState>) {
    this.#state = { ...this.#state, ...s };
    this.onChange();
  }
  /** What is cut now, and with what. */
  get form(): Form {
    const { task, round } = this.#state;
    return task.forms[round ? 1 : 0];
  }
  get tool(): Tool {
    return forms[this.form].tool;
  }
  get answers(): readonly PaperAnswer[] {
    const { phase, round, task } = this.#state;
    if (phase !== "guess" || this.example.on) return [];
    return [task.tools, task.blows, piles][round] as readonly PaperAnswer[];
  }
  get #is(): PaperAnswer {
    const { round } = this.#state;
    if (!round) return this.tool;
    return round === 1 ? (counts[forms[this.form].blows - 1] as PaperAnswer) : "sheets-50";
  }
  get correct(): boolean {
    return this.#state.chosen === this.#is;
  }
  choose(a: PaperAnswer) {
    const { tried, wrong, right } = this.#state;
    if (!this.answers.includes(a) || tried.includes(a)) return;
    const hit = a === this.#is;
    this.#gone = 0;
    this.#set({ phase: "cuts", chosen: a, point: null, wrong: wrong + +!hit, right: right + +hit });
  }
  /** The blows that one looks at now: with which chisel, and how many. */
  get blows(): { tool: Tool; many: number } | null {
    const { phase, chosen, round } = this.#state;
    if (phase !== "cuts" || !chosen || round === 2) return null;
    if (round) return { tool: this.tool, many: many(chosen) };
    // A chisel that isn't the right one leaves its form once, on a sheet for trying.
    return { tool: chosen as Tool, many: this.correct ? forms[this.form].blows : 1 };
  }
  get #takes(): number {
    const { blows } = this;
    return blows ? BLOW.begins + blows.many * BLOW.each + BLOW.ends : OPENS;
  }
  /** Time goes on, in seconds. */
  tick(dt: number) {
    if (this.#state.phase !== "cuts") return;
    this.#gone += dt;
    if (this.#gone >= this.#takes) this.saw();
  }
  /** One has seen what the blows make, also whoever doesn't want to see the rest of it. */
  saw() {
    if (this.#state.phase === "cuts") this.#set({ phase: this.correct ? "right" : "saw" });
  }
  next() {
    const { phase, round, tried, chosen } = this.#state;
    const clean = { chosen: null, hints: 0, point: null };
    // All the sheets hang there already, so nobody has to guess that once more.
    if ((phase === "saw" || phase === "right") && round === 2)
      this.#set({ ...clean, phase: "over", tried: [] });
    else if (phase === "saw")
      this.#set({ ...clean, phase: "guess", tried: chosen ? [...tried, chosen] : tried });
    else if (phase === "right")
      this.#set({ ...clean, phase: "guess", tried: [], round: (round + 1) as PaperState["round"] });
  }

  // ---- What one finds out, and help

  get points(): readonly PaperPoint[] {
    const { phase, round } = this.#state;
    if (this.example.on || phase !== "guess") return [];
    return [round === 2 ? "side" : "chisels", "feast"];
  }
  point(id: PaperPoint | null) {
    const { point, seen } = this.#state;
    if (id && !this.points.includes(id)) return;
    const to = id === point ? null : id;
    this.#set({ point: to, seen: to && !seen.includes(to) ? [...seen, to] : seen });
  }
  get asks(): boolean {
    return this.#state.phase === "guess" && !this.example.on;
  }
  get hints(): boolean {
    return this.asks && this.#state.hints < HINTS;
  }
  hint() {
    if (this.hints) this.#set({ hints: this.#state.hints + 1, point: null });
  }
  shows(way: Showing) {
    if (!this.asks && !this.example.on) return;
    show(this.example, way, () => [0, 1, 2]);
    this.#set({ point: null });
  }
}
