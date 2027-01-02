import { Example, type Showing, show } from "@brainy/game-sdk";

/** Who lives in this sea, and whether it has to go up to breathe. */
export const animals = {
  dolphin: { breathes: true },
  "grey-whale": { breathes: true },
  "blue-shark": { breathes: false },
  "whale-shark": { breathes: false },
} as const;
export type Animal = keyof typeof animals;
const all = Object.keys(animals) as Animal[];
export const isAnimal = (a: unknown): a is Animal => all.includes(a as Animal);
/** It breathes air, so it goes up: it is a mammal. Whoever takes what they need out of the water is a fish here. */
export const breathes = (a: Animal) => animals[a].breathes;

/** First two are next to each other: one of them, or both. Then one that is far away: yes or no. */
export type Answer = Animal | "both" | "up" | "stays";
export type Clue = "tail" | "head";
/** What an explanation at the side is about. The jelly is no clue: it is a way on to another subject. */
export type SeaPoint = Clue | "jelly";
/**
 * One guesses, looks after whoever was chosen, and then reads what was seen (`saw`) or why it is so (`right`). `over`: one
 * has shown with an animal that nobody spoke of that it was understood.
 */
export type SeaPhase = "guess" | "follows" | "saw" | "right" | "over";
export interface SeaTask {
  /** One that breathes air and a fish, in any order. */
  pair: readonly [Animal, Animal];
  /** The circles, in their order. */
  answers: readonly Answer[];
  /** The ones that come after them, far away. Most need only the first. */
  far: readonly [Animal, Animal];
}
export interface SeaState {
  task: SeaTask;
  /** 0: the two. After that: how many came by far away, from 1 on. */
  round: number;
  phase: SeaPhase;
  /** What was chosen last, and what was chosen before in this round and isn't it. */
  chosen: Answer | null;
  tried: readonly Answer[];
  point: SeaPoint | null;
  seen: readonly SeaPoint[];
  hints: number;
  wrong: number;
  right: number;
}
export interface SeaKept {
  pair: readonly [Animal, Animal];
  far: readonly [Animal, Animal];
  round: number;
}
const HINTS = 2;
/** Seconds: as long as it takes to go up, to breathe and to come back. */
export const FOLLOWS = 4.6;
/** Nobody has to guess for ever: after so many far away one goes on anyway. */
const FAR = 2;

function mixed<A>(list: readonly A[], random: () => number): A[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [out[i], out[k]] = [out[k] as A, out[i] as A];
  }
  return out;
}
const taskOf = (pair: SeaTask["pair"], far: SeaTask["far"], random: () => number): SeaTask => ({
  pair,
  far,
  answers: mixed<Answer>([...pair, "both"], random),
});
/** The first time the two that are easiest to tell apart, and afterwards any two. The others come by far away. */
export function seaTask(random: () => number, first = false): SeaTask {
  const one = (up: boolean) =>
    mixed(
      all.filter((a) => breathes(a) === up),
      random,
    )[0] as Animal;
  const two: [Animal, Animal] = first ? ["dolphin", "blue-shark"] : [one(true), one(false)];
  const pair = mixed(two, random) as [Animal, Animal];
  const far = mixed(
    all.filter((a) => !two.includes(a)),
    random,
  ) as [Animal, Animal];
  return taskOf(pair, far, random);
}

/** The window under the sea, without anything that is seen. */
export class Sea {
  #state: SeaState;
  #gone = 0;
  readonly #random: () => number;
  /** Something changed. */
  onChange: () => void = () => {};
  /** The steps of an example: the small fish that swim there too. */
  readonly example = new Example<number>();

  constructor(random: () => number, first = false, kept?: unknown) {
    this.#random = random;
    this.#state = this.#begin(seaTask(random, first));
    this.#again(kept);
  }
  #begin(task: SeaTask): SeaState {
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
  /** What one finds again after the app was closed: the same animals, and the same question. */
  #again(kept: unknown) {
    if (typeof kept !== "object" || !kept) return;
    const { pair, far, round } = kept as Partial<SeaKept>;
    if (!Array.isArray(pair) || !Array.isArray(far) || !Number.isInteger(round)) return;
    const four = [...pair, ...far];
    if (pair.length !== 2 || four.length !== 4 || !four.every(isAnimal) || new Set(four).size !== 4) return;
    if (breathes(pair[0]) === breathes(pair[1]) || (round as number) < 0 || (round as number) > FAR) return;
    const task = taskOf([pair[0], pair[1]], [far[0], far[1]], this.#random);
    this.#state = { ...this.#begin(task), round: round as number };
  }
  get state() {
    return this.#state;
  }
  get keeps(): SeaKept {
    const { task, round } = this.#state;
    return { pair: task.pair, far: task.far, round };
  }
  #set(s: Partial<SeaState>) {
    this.#state = { ...this.#state, ...s };
    this.onChange();
  }
  /** The one that is far away now. */
  get far(): Animal | null {
    const { round, task } = this.#state;
    return round ? (task.far[round - 1] ?? null) : null;
  }
  /** What one chooses from now. What was tried and isn't it stays there, and can't be chosen again. */
  get answers(): readonly Answer[] {
    const { phase, round, task } = this.#state;
    if (phase !== "guess" || this.example.on) return [];
    return round ? ["up", "stays"] : task.answers;
  }
  get #is(): Answer {
    const { far } = this;
    if (far) return breathes(far) ? "up" : "stays";
    return this.#state.task.pair.find(breathes) as Animal;
  }
  get correct(): boolean {
    return this.#state.chosen === this.#is;
  }
  choose(a: Answer) {
    const { tried, wrong, right } = this.#state;
    if (!this.answers.includes(a) || tried.includes(a)) return;
    const hit = a === this.#is;
    this.#gone = 0;
    this.#set({ phase: "follows", chosen: a, point: null, wrong: wrong + +!hit, right: right + +hit });
  }
  /** Who one looks after: whoever was chosen, and the one that is far away. */
  get follows(): readonly Animal[] {
    const { phase, chosen, task } = this.#state;
    if (phase !== "follows" || !chosen) return [];
    if (this.far) return [this.far];
    return chosen === "both" ? task.pair : isAnimal(chosen) ? [chosen] : [];
  }
  /** Time goes on, in seconds. */
  tick(dt: number) {
    if (this.#state.phase !== "follows") return;
    this.#gone += dt;
    if (this.#gone >= FOLLOWS) this.saw();
  }
  /** One has seen who goes up, also whoever doesn't want to see the rest of it. */
  saw() {
    if (this.#state.phase === "follows") this.#set({ phase: this.correct ? "right" : "saw" });
  }
  next() {
    const { phase, round, tried, chosen } = this.#state;
    const clean = { chosen: null, hints: 0, point: null };
    if (phase === "saw" && !round)
      this.#set({ ...clean, phase: "guess", tried: chosen ? [...tried, chosen] : tried });
    else if (phase === "right" ? !round : phase === "saw" && round < FAR)
      this.#set({ ...clean, phase: "guess", tried: [], round: round + 1 });
    else if (phase === "right" || phase === "saw") this.#set({ ...clean, phase: "over", tried: [] });
  }

  // ---- What one finds out, and help

  /** One whose head can't be seen gives only its tail. That is enough. */
  get points(): readonly SeaPoint[] {
    const { phase, round } = this.#state;
    if (this.example.on || phase === "follows") return [];
    return phase === "guess" ? (round ? ["tail", "jelly"] : ["tail", "head", "jelly"]) : ["jelly"];
  }
  point(id: SeaPoint | null) {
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
