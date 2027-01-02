import { Example, type Showing, show } from "@brainy/game-sdk";

/** One guesses, looks at what comes of it, and reads what was seen (`saw`) or why it is so (`right`). */
export type StopPhase = "guess" | "looks" | "saw" | "right" | "over";
export interface StopState<T, A extends string, P extends string> {
  task: T;
  /** Which question of this place it is, from 0. */
  round: number;
  phase: StopPhase;
  chosen: A | null;
  /** What was chosen before in this round and isn't it. */
  tried: readonly A[];
  point: P | null;
  seen: readonly P[];
  hints: number;
  wrong: number;
  right: number;
}
const HINTS = 2;

export function mixed<A>(list: readonly A[], random: () => number): A[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [out[i], out[k]] = [out[k] as A, out[i] as A];
  }
  return out;
}
export const whole = (random: () => number, n: number) => Math.min(n - 1, Math.floor(random() * n));
export const isWhole = (n: unknown, most: number): n is number =>
  Number.isInteger(n) && Number(n) >= 0 && Number(n) < most;

/** A place on the way, where one finds out a few things one after the other, without anything that is seen. */
export abstract class Stop<T, A extends string, P extends string> {
  #state: StopState<T, A, P>;
  #gone = 0;
  onChange: () => void = () => {};
  /** The steps of an example, which is asked of nobody. */
  readonly example = new Example<number>();

  /** So many questions there are. */
  protected abstract readonly rounds: number;
  /** What one chooses from in this round. */
  protected abstract get offers(): readonly A[];
  protected abstract get is(): A;
  /** So many seconds one looks at what comes of it. */
  protected abstract get takes(): number;
  /** What one may look at from the side. */
  protected abstract get sides(): readonly P[];
  /** What one saw shows the answer, so nobody has to guess it once more. */
  protected get tells(): boolean {
    return false;
  }
  /** What is kept of it, in the middle. */
  abstract get keeps(): unknown;

  constructor(task: T, round = 0) {
    this.#state = {
      task,
      round,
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
  get state() {
    return this.#state;
  }
  #set(s: Partial<StopState<T, A, P>>) {
    this.#state = { ...this.#state, ...s };
    this.onChange();
  }
  get answers(): readonly A[] {
    return this.#state.phase === "guess" && !this.example.on ? this.offers : [];
  }
  get correct(): boolean {
    return this.#state.chosen === this.is;
  }
  choose(a: A) {
    const { tried, wrong, right } = this.#state;
    if (!this.answers.includes(a) || tried.includes(a)) return;
    const hit = a === this.is;
    this.#gone = 0;
    this.#set({ phase: "looks", chosen: a, point: null, wrong: wrong + +!hit, right: right + +hit });
  }
  /** Time goes on, in seconds. */
  tick(dt: number) {
    if (this.#state.phase !== "looks") return;
    this.#gone += dt;
    if (this.#gone >= this.takes) this.saw();
  }
  /** One has seen what comes of it, also whoever doesn't want to see the rest. */
  saw() {
    if (this.#state.phase === "looks") this.#set({ phase: this.correct ? "right" : "saw" });
  }
  next() {
    const { phase, round, tried, chosen } = this.#state;
    if (phase !== "saw" && phase !== "right") return;
    const clean = { chosen: null, hints: 0, point: null };
    if (phase === "saw" && !this.tells)
      this.#set({ ...clean, phase: "guess", tried: chosen ? [...tried, chosen] : tried });
    else if (round === this.rounds - 1) this.#set({ ...clean, phase: "over", tried: [] });
    else this.#set({ ...clean, phase: "guess", tried: [], seen: [], round: round + 1 });
  }

  // ---- What one finds out, and help

  get points(): readonly P[] {
    return this.#state.phase === "guess" && !this.example.on ? this.sides : [];
  }
  point(id: P | null) {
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
