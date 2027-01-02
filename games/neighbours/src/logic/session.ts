import type { Showing, SoFar } from "@brainy/game-sdk";
import { type Answer, Sea, type SeaPoint, type SeaState } from "./sea";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** `opens` says what one finds out on this way, `sea` is the window under the ship, and at the end one sees all of it. */
export type Phase = "opens" | "sea" | "over";
export interface State {
  phase: Phase;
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
  #sea: Sea;
  #state: State;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    const saved =
      typeof o.saved === "object" && o.saved ? (o.saved as { phase?: unknown; sea?: unknown }) : null;
    this.#sea = this.#dives(!saved, saved?.sea);
    if (saved?.phase === "sea") this.#phase = "sea";
    this.#state = this.#make();
  }
  #dives(first: boolean, kept?: unknown): Sea {
    const sea = new Sea(this.#random, first, kept);
    sea.onChange = () => this.#changed();
    return sea;
  }
  #make(): State {
    return { phase: this.#phase, sea: this.#sea.state };
  }
  #changed() {
    this.#state = this.#make();
    for (const f of this.#listeners) f();
  }
  get state() {
    return this.#state;
  }
  get sea() {
    return this.#sea;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  /** What is kept of it, in the middle. */
  get begun() {
    return this.#phase === "sea" ? { phase: this.#phase, sea: this.#sea.keeps } : null;
  }

  /** Goes on from what one only reads. */
  next() {
    if (this.#phase === "opens") this.#phase = "sea";
    else if (this.#phase === "sea") {
      if (this.#sea.state.phase !== "over") return this.#sea.next();
      this.#phase = "over";
      const { right, wrong } = this.#sea.state;
      this.#o.onFinish({ correct: right, total: right + wrong, durationMs: this.#now() - this.#since });
      this.#o.onMoment("sea-breath");
    } else return;
    this.#changed();
  }
  /** Once more, with other animals. */
  restart() {
    this.#since = this.#now();
    this.#sea = this.#dives(false);
    this.#phase = "sea";
    this.#changed();
  }
  choose(a: Answer) {
    if (this.#phase === "sea") this.#sea.choose(a);
  }
  tick(dt: number) {
    if (this.#phase === "sea") this.#sea.tick(dt);
  }
  get points(): readonly SeaPoint[] {
    return this.#phase === "sea" ? this.#sea.points : [];
  }
  point(id: SeaPoint | null) {
    if (this.#phase === "sea") this.#sea.point(id);
  }
  get asks() {
    return this.#phase === "sea" && this.#sea.asks;
  }
  get hints() {
    return this.#phase === "sea" && this.#sea.hints;
  }
  hint() {
    if (this.hints) this.#sea.hint();
  }
  shows(way: Showing) {
    if (this.#phase === "sea") this.#sea.shows(way);
  }
}
/** How it goes, for the door to help. */
export const soFar = ({ phase, sea: { wrong, right, round } }: State): SoFar => ({
  wrong,
  right,
  over: phase === "over",
  at: `${phase} ${round}`,
});
