import type { Showing, SoFar } from "@brainy/game-sdk";
import { Canoe, type CanoeAnswer, type CanoePoint, type CanoeState } from "./canoe";
import { Paper, type PaperAnswer, type PaperPoint, type PaperState } from "./paper";
import { Canyon, type RockAnswer, type RockPoint, type RockState } from "./rock";
import { type Answer, Sea, type SeaPoint, type SeaState } from "./sea";
import { type Neighbour, Way, type WayPoint, type WayState } from "./way";

export interface Result {
  correct: number;
  total: number;
  durationMs: number;
}
/** What one chooses, and what one may look at from the side, in any of the places. */
export type Choice = Answer | PaperAnswer | RockAnswer | CanoeAnswer | Neighbour;
export type Point = SeaPoint | PaperPoint | RockPoint | CanoePoint | WayPoint;
/**
 * Where one has something to find out, in the order of the way: `paper` is the yard in Mexico, `way` is before the globe,
 * where one looks for the next neighbour, `sea` is the window under the ship, `rock` is the canyon in the United States,
 * `north` is before the globe again, and `canoe` is the coast of Canada.
 */
export const places = ["paper", "way", "sea", "rock", "north", "canoe"] as const;
export type Place = (typeof places)[number];
/** `opens` says what one finds out on this way, and at the end one sees all of it. */
export type Phase = "opens" | Place | "over";
export const isPlace = (p: unknown): p is Place => places.some((q) => q === p);
interface All {
  paper: Paper;
  way: Way;
  sea: Sea;
  rock: Canyon;
  north: Way;
  canoe: Canoe;
}
export type State = { phase: Phase } & {
  [P in Place]: {
    paper: PaperState;
    way: WayState;
    sea: SeaState;
    rock: RockState;
    north: WayState;
    canoe: CanoeState;
  }[P];
};
/** What the app hears of when one goes on from there. */
const MOMENTS: Partial<Record<Place, string>> = {
  paper: "paper-cut",
  sea: "sea-breath",
  rock: "canyon-read",
  canoe: "canoe-opened",
};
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
  #all: All;
  #state: State;

  constructor(o: Options) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#now = o.now ?? Date.now;
    this.#since = this.#now();
    const saved = typeof o.saved === "object" && o.saved ? (o.saved as Record<string, unknown>) : null;
    this.#all = this.#begins(!saved, saved ?? {});
    if (isPlace(saved?.phase)) this.#phase = saved.phase;
    this.#state = this.#make();
  }
  #begins(first: boolean, kept: Record<string, unknown>): All {
    const r = this.#random;
    const all: All = {
      paper: new Paper(r, first, kept.paper),
      way: new Way("MX", r, first, kept.way),
      sea: new Sea(r, first, kept.sea),
      rock: new Canyon(r, first, kept.rock),
      north: new Way("US", r, first, kept.north),
      canoe: new Canoe(r, first, kept.canoe),
    };
    for (const p of places) all[p].onChange = () => this.#changed();
    return all;
  }
  #make(): State {
    const { paper, way, sea, rock, north, canoe } = this.#all;
    return {
      phase: this.#phase,
      paper: paper.state,
      way: way.state,
      sea: sea.state,
      rock: rock.state,
      north: north.state,
      canoe: canoe.state,
    };
  }
  #changed() {
    this.#state = this.#make();
    for (const f of this.#listeners) f();
  }
  get state() {
    return this.#state;
  }
  get paper() {
    return this.#all.paper;
  }
  /** Where one looks for the next neighbour: the one that one is before now, or the first. */
  get way() {
    return this.#phase === "north" ? this.#all.north : this.#all.way;
  }
  get rock() {
    return this.#all.rock;
  }
  get canoe() {
    return this.#all.canoe;
  }
  get sea() {
    return this.#all.sea;
  }
  /** Where one has something to find out now. Null: one only reads. */
  get here(): All[Place] | null {
    return isPlace(this.#phase) ? this.#all[this.#phase] : null;
  }
  subscribe = (f: () => void) => {
    this.#listeners.add(f);
    return () => this.#listeners.delete(f);
  };
  /** What is kept of it, in the middle. */
  get begun() {
    if (!this.here) return null;
    return { phase: this.#phase, ...Object.fromEntries(places.map((p) => [p, this.#all[p].keeps])) };
  }

  /** Goes on from what one only reads. */
  next() {
    const { here } = this;
    if (here && here.state.phase !== "over") {
      here.next();
      // Before the globe nothing is left to read after that, so one sets off at once.
      if (!(here instanceof Way) || this.here?.state.phase !== "over") return;
    }
    const was = this.#phase;
    if (was === "over") return;
    const on = was === "opens" ? places[0] : places[places.indexOf(was) + 1];
    this.#phase = on ?? "over";
    if (!on) {
      const all = places.map((p) => this.#all[p].state);
      const sum = (k: "right" | "wrong") => all.reduce((n, s) => n + s[k], 0);
      const correct = sum("right");
      this.#o.onFinish({
        correct,
        total: correct + sum("wrong"),
        durationMs: this.#now() - this.#since,
      });
    }
    const moment = was === "opens" ? undefined : MOMENTS[was];
    if (moment) this.#o.onMoment(moment);
    this.#changed();
  }
  /** Once more, with another paper and other animals. */
  restart(phase: Place = "paper") {
    this.#since = this.#now();
    this.#all = this.#begins(false, {});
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
    // Each place only takes what it offers.
    (this.here as { choose(a: Choice): void } | null)?.choose(a);
  }
  /** One looks at what comes of it, and it goes on by itself. */
  get looks(): boolean {
    const phase = this.here?.state.phase;
    return phase === "follows" || phase === "looks";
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
    (this.here as { point(id: Point | null): void } | null)?.point(id);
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
export const soFar = (state: State): SoFar => {
  const { phase } = state;
  const { wrong, right, round } = state[isPlace(phase) ? phase : "paper"];
  return { wrong, right, over: phase === "over", at: `${phase} ${round}` };
};
