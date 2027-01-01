import { climb, ground, pick, type Rung, rungOf, shuffled } from "./ladder";
import {
  AIR,
  type Air,
  COLDER,
  harmOf,
  LATS,
  type LandsTask,
  type Lat,
  MILD,
  PLANTS,
  type Plant,
} from "./lands-item";

/** What is asked at one moment. A task is one or two of them, and the second one is about why. */
export type Ask =
  /** Where a plant grows. */
  | { is: "plant"; plant: Plant; of: readonly Lat[] }
  /** Where the weather is like that. */
  | { is: "weather"; of: readonly Lat[]; at: readonly Lat[] }
  /** What the weather is where one has just planted. */
  | { is: "air"; lat: Lat; plant: Plant; of: readonly Air[] }
  /** What grows where one stands. */
  | { is: "grows"; lat: Lat; of: readonly Plant[] }
  /** Why nothing grows there. */
  | { is: "bare"; lat: Lat; of: readonly ("ice" | "dark" | "air")[] }
  /** Why it is colder in the north, how much larger the same beam gets there, and how much less warm. */
  | { is: "cold"; of: readonly ("spread" | "far" | "snow")[] }
  | { is: "twice"; of: readonly number[] }
  | { is: "half"; of: readonly ("half" | "same" | "twice")[] }
  /** At what height it freezes, and where on earth it is as warm as halfway up. */
  | { is: "freeze"; warm: number; of: readonly number[] }
  | { is: "like"; warm: number; high: number; of: readonly Lat[] };

/** How much larger the spot of the same beam is at 60 degrees: one over the cosine. */
export const SPREAD = Math.round(1 / Math.cos((60 * Math.PI) / 180));
export const zeroAt = (warm: number) => warm / COLDER;
export const mildAt = (warm: number) => (warm - MILD) / COLDER;

/** Whether what was chosen is right. There may be more than one right place. */
export function fits(ask: Ask, i: number): boolean {
  const it = ask.of[i];
  if (it === undefined) return false;
  switch (ask.is) {
    case "plant":
      return !harmOf(ask.plant, it as Lat);
    case "weather":
      return ask.at.includes(it as Lat);
    case "air":
      return it === AIR[ask.lat];
    case "grows":
      return !harmOf(it as Plant, ask.lat);
    case "bare":
      return it === "ice";
    case "cold":
      return it === "spread";
    case "twice":
      return it === SPREAD;
    case "half":
      return it === "half";
    case "freeze":
      return it === zeroAt(ask.warm);
    case "like":
      return it === 45;
  }
}

/** The first thing that a task asks. */
export function firstOf(task: LandsTask, random: () => number): Ask {
  switch (task.ask) {
    case "plant":
      return { is: "plant", plant: task.plant, of: LATS };
    case "weather":
      return { is: "weather", of: LATS, at: task.at };
    case "sun":
      return task.about === "cold"
        ? { is: "cold", of: shuffled(["spread", "far", "snow"] as const, random) }
        : { is: "twice", of: [SPREAD - 0.5, SPREAD, SPREAD * 2] };
    case "peak": {
      const zero = zeroAt(task.warm);
      // Where the right one stands says nothing.
      const ways = [1, 1.5]
        .flatMap((step) => [-2, -1, 0].map((from) => [0, 1, 2].map((k) => zero + (from + k) * step)))
        .filter((w) => (w[0] ?? 0) > 0 && (w[2] ?? 9) <= HIGHEST);
      return { is: "freeze", warm: task.warm, of: pickOne(ways, random) ?? [zero] };
    }
  }
}
/** The mountain of the street is a little higher than that, in kilometres. */
export const HIGHEST = 6;
const pickOne = <V>(all: readonly V[], random: () => number) => all[Math.floor(random() * all.length)];

/** What is asked after the first one, or null. `i`: what was chosen there. */
export function thenOf(task: LandsTask, first: Ask, i: number, random: () => number): Ask | null {
  const lat = first.of[i] as Lat;
  const three = <V>(right: V, all: readonly V[]) =>
    shuffled([right, ...shuffled(all, random).slice(0, 2)], random);
  switch (first.is) {
    case "plant":
      return {
        is: "air",
        lat,
        plant: first.plant,
        of: three<Air>(
          AIR[lat],
          (["wet", "dry", "four", "cold"] as const).filter((a) => a !== AIR[lat]),
        ),
      };
    case "weather": {
      const grow = PLANTS.filter((p) => !harmOf(p, lat));
      const right = pickOne(grow, random);
      if (!right) return { is: "bare", lat, of: shuffled(["ice", "dark", "air"] as const, random) };
      return {
        is: "grows",
        lat,
        of: three<Plant>(
          right,
          PLANTS.filter((p) => harmOf(p, lat)),
        ),
      };
    }
    case "twice":
      return { is: "half", of: shuffled(["half", "same", "twice"] as const, random) };
    case "freeze":
      return task.ask === "peak"
        ? { is: "like", warm: task.warm, high: mildAt(task.warm), of: [0, 45, 90] }
        : null;
    default:
      return null;
  }
}

export interface LandsKept extends Rung {
  lately: string[];
}
export const LANDS_TOP = 4;
const LATELY = 3;
export const landsNothing: LandsKept = { ...ground, lately: [] };
export function landsKeptOf(value: unknown): LandsKept {
  const lately = (value as Partial<LandsKept> | null)?.lately;
  return {
    ...rungOf(value, LANDS_TOP),
    lately: Array.isArray(lately) ? lately.filter((x) => typeof x === "string").slice(-LATELY) : [],
  };
}

export interface LandsState {
  task: LandsTask;
  ask: Ask;
  /** The same one is asked until it is right. `unsure`: the last one that was chosen isn't. */
  phase: "ask" | "unsure" | "done";
  /** What was chosen last, as an index of what one can choose. */
  chosen: number | null;
  tried: readonly number[];
  missed: number;
  hints: number;
  helped: number;
  solved: number;
}
export interface LandsOptions {
  tasks: readonly LandsTask[];
  kept: LandsKept;
  keep(kept: LandsKept): void;
  random?(): number;
}
export const LANDS_HINTS = 3;

/** What grows where, and why, without anything that is seen. */
export class Lands {
  #o: LandsOptions;
  #random: () => number;
  #rung: LandsKept;
  #state: LandsState;

  constructor(o: LandsOptions) {
    this.#o = o;
    this.#random = o.random ?? Math.random;
    this.#rung = o.kept;
    this.#state = this.#begin(0);
  }
  get state(): LandsState {
    return this.#state;
  }
  get level() {
    return this.#rung.at;
  }
  #begin(solved: number): LandsState {
    const task = pick(this.#o.tasks, this.#rung.at, this.#rung.lately, this.#random);
    return {
      task,
      ask: firstOf(task, this.#random),
      phase: "ask",
      chosen: null,
      tried: [],
      missed: 0,
      hints: 0,
      helped: 0,
      solved,
    };
  }
  choose(i: number) {
    const s = this.#state;
    if (s.phase === "done" || s.ask.of[i] === undefined || s.tried.includes(i)) return;
    if (!fits(s.ask, i)) {
      this.#state = { ...s, phase: "unsure", chosen: i, tried: [...s.tried, i], missed: s.missed + 1 };
      return;
    }
    const then = thenOf(s.task, s.ask, i, this.#random);
    if (then) {
      this.#state = { ...s, ask: then, phase: "ask", chosen: null, tried: [], hints: 0 };
      return;
    }
    this.#state = { ...s, phase: "done", chosen: i, solved: s.solved + 1 };
    this.#rung = {
      ...climb(this.#rung, s.missed, s.helped, LANDS_TOP),
      lately: [...this.#rung.lately, s.task.id].slice(-LATELY),
    };
    this.#o.keep(this.#rung);
  }
  next() {
    if (this.#state.phase === "done") this.#state = this.#begin(this.#state.solved);
  }
  /** Goes away in the middle: what was solved is over, and anything else waits as it is. */
  leave() {
    this.next();
  }
  hint() {
    const s = this.#state;
    if (s.phase === "done" || s.hints >= LANDS_HINTS) return;
    this.#state = { ...s, hints: s.hints + 1, helped: s.helped + 1 };
  }
}
