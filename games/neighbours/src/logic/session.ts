import type { Showing, SoFar } from "@brainy/game-sdk";
import { Paper, type PaperAnswer, type PaperPoint, type PaperState } from "./paper";
import { type Answer, Sea, type SeaPoint, type SeaState } from "./sea";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** What one chooses, and what one may look at from the side, in any of the places. */
export type Choice = Answer | PaperAnswer;
export type Point = SeaPoint | PaperPoint;
/**
 * `opens` says what one finds out on this way, `paper` is the yard in Mexico, `sea` is the window under the ship, and at
 * the end one sees all of it.
 */
export type Phase = "opens" | "paper" | "sea" | "over";
export interface State {
  phase: Phase;
  paper: PaperState;
  sea: SeaState;
}
export interface Options {
  onFinish(result: Result): void;
  onMoment(name: string): void;
  saved?: unknown;
  now?(): number;
  random?(): number;
}

/** A way between neighbours, without anything that is seen. Time goes on by `tick`. */
export class Session {
  readonly #o: Options;
  readonly #listeners = new Set<() => void>();
  readonly #random: () => number;
  readonly #now: () => number;
  #since: number;
  #phase: Phase = "opens";
  #paper: Paper;
  #sea: Sea;
  #state: State;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    const saved =
      typeof o.saved === "object" && o.saved
        ? (o.saved as { phase?: unknown; paper?: unknown; sea?: unknown })
        : null;
    this.#paper = this.#cuts(!saved, saved?.paper);
    this.#sea = this.#dives(!saved, saved?.sea);
    if (saved?.phase === "sea" || saved?.phase === "paper") this.#phase = saved.phase;
    this.#state = this.#make();
  }
  #cuts(first: boolean, kept?: unknown): Paper {
    const paper = new Paper(this.#random, first, kept);
    paper.onChange = () => this.#changed();
    return paper;
  }
  #dives(first: boolean, kept?: unknown): Sea {
    const sea = new Sea(this.#random, first, kept);
    sea.onChange = () => this.#changed();
    return sea;
  }
  #make(): State {
    return { phase: this.#phase, paper: this.#paper.state, sea: this.#sea.state };
  }
  #changed() {
    this.#state = this.#make();
    for (const f of this.#listeners) f();
  }
  get state() {
    return this.#state;
  }
  get paper() {
    return this.#paper;
  }
  get sea() {
    return this.#sea;
  }
  /** Where one has something to find out now. Null: one only reads. */
  get here(): Paper | Sea | null {
    return this.#phase === "paper" ? this.#paper : this.#phase === "sea" ? this.#sea : null;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  /** What is kept of it, in the middle. */
  get begun() {
    return this.here ? { phase: this.#phase, paper: this.#paper.keeps, sea: this.#sea.keeps } : null;
  }

  /** Goes on from what one only reads. */
  next() {
    const { here } = this;
    if (here && here.state.phase !== "over") return here.next();
    if (this.#phase === "opens") this.#phase = "paper";
    else if (this.#phase === "paper") {
      this.#phase = "sea";
      this.#o.onMoment("paper-cut");
    } else if (this.#phase === "sea") {
      this.#phase = "over";
      const [a, b] = [this.#paper.state, this.#sea.state];
      const right = a.right + b.right;
      this.#o.onFinish({
        correct: right,
        total: right + a.wrong + b.wrong,
        durationMs: this.#now() - this.#since,
      });
      this.#o.onMoment("sea-breath");
    } else return;
    this.#changed();
  }
  /** Once more, with another paper and other animals. */
  restart(phase: "paper" | "sea" = "paper") {
    this.#since = this.#now();
    this.#paper = this.#cuts(false);
    this.#sea = this.#dives(false);
    this.#phase = phase;
    this.#changed();
  }
  get answers(): readonly Choice[] {
    return this.here?.answers ?? [];
  }
  /** What was chosen before and isn't it. */
  get tried(): readonly Choice[] {
    return this.here?.state.tried ?? [];
  }
  choose(a: Choice) {
    if (this.#phase === "paper") this.#paper.choose(a as PaperAnswer);
    else if (this.#phase === "sea") this.#sea.choose(a as Answer);
  }
  /** One looks at what comes of it, and it goes on by itself. */
  get looks(): boolean {
    const phase = this.here?.state.phase;
    return phase === "follows" || phase === "cuts";
  }
  saw() {
    this.here?.saw();
  }
  tick(dt: number) {
    this.here?.tick(dt);
  }
  get points(): readonly Point[] {
    return this.here?.points ?? [];
  }
  point(id: Point | null) {
    if (this.#phase === "paper") this.#paper.point(id as PaperPoint | null);
    else if (this.#phase === "sea") this.#sea.point(id as SeaPoint | null);
  }
  /** What one looks at from the side now. */
  get open(): Point | null {
    return this.here?.state.point ?? null;
  }
  get asks() {
    return !!this.here?.asks;
  }
  get hints() {
    return !!this.here?.hints;
  }
  hint() {
    this.here?.hint();
  }
  shows(way: Showing) {
    this.here?.shows(way);
  }
  /** The step of the example that one sees now. */
  get step(): number | null {
    return this.here?.example.now ?? null;
  }
}
/** How it goes, for the door to help. */
export const soFar = ({ phase, paper, sea }: State): SoFar => {
  const { wrong, right, round } = phase === "paper" ? paper : sea;
  return { wrong, right, over: phase === "over", at: `${phase} ${round}` };
};
