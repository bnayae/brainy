/** What one may learn of the plants beside the pots: some steps forth and back, and before two of them one guesses. */
export const STEPS = ["home", "dark", "sugar", "warm", "roots"] as const;
export type Step = (typeof STEPS)[number] | "on";
const ALL: readonly Step[] = [...STEPS, "on"];

/** Who stands there, and how much sun and water is good for each, out of three. */
export const HOMES = [
  { plant: "papyrus", sun: 3, water: 3 },
  { plant: "fern", sun: 1, water: 2 },
  { plant: "cactus", sun: 3, water: 1 },
] as const;
/** How warm it is under each of the lamps. A bean comes up best at about 27 degrees, and hardly at all in the other two. */
export const DEGREES = [10, 27, 40] as const;
/** Where one may go on to. */
export const WAYS = ["countries", "chemistry", "rain"] as const;
export type Onward = (typeof WAYS)[number];

/** What may be opened at the sides while one guesses. Each helps, and none of them says the answer. */
export const POINTS = {
  home: ["sun", "rain", "stem", "leaves", "root"],
  warm: ["seed", "drinks", "warm", "soil"],
} as const;
export type Guess = keyof typeof POINTS;
export type PointId = (typeof POINTS)[Guess][number];
const RIGHT: Readonly<Record<Guess, number>> = { home: 2, warm: 1 };
export const isGuess = (step: Step): step is Guess => step in POINTS;

export interface PlantsState {
  step: Step;
  /** What was chosen in this step and isn't it, and which of them was the last. */
  tried: readonly number[];
  last: number | null;
  /** The answer of this step was found. */
  found: boolean;
  point: PointId | null;
  seen: ReadonlySet<PointId>;
}

/** An explanation that goes as fast as whoever reads it. */
export class Explained {
  #open = false;
  #at = 0;
  readonly #tried = new Map<Step, number[]>();
  readonly #found = new Set<Step>();
  #last: number | null = null;
  #point: PointId | null = null;
  readonly #seen = new Set<PointId>();

  get open() {
    return this.#open;
  }
  get state(): PlantsState {
    const step = ALL[this.#at] as Step;
    return {
      step,
      tried: this.#tried.get(step) ?? [],
      last: this.#last,
      found: this.#found.has(step),
      point: this.#point,
      seen: this.#seen,
    };
  }
  /** What was found stays found, and one begins at the beginning. */
  start() {
    this.#open = true;
    this.#go(0);
  }
  close() {
    this.#open = false;
    this.#go(0);
  }
  #go(at: number) {
    this.#at = at;
    this.#last = null;
    this.#point = null;
  }
  /** One is asked now, and hasn't found it yet. */
  get asks(): boolean {
    const { step, found } = this.state;
    return isGuess(step) && !found;
  }
  get first() {
    return this.#at === 0;
  }
  next() {
    if (!this.#open || this.asks || this.#at >= ALL.length - 1) return;
    this.#go(this.#at + 1);
  }
  back() {
    if (this.#open && !this.first) this.#go(this.#at - 1);
  }
  can(i: number) {
    return this.#open && this.asks && !this.#point && i >= 0 && !this.state.tried.includes(i);
  }
  /** Gives whether that is it. */
  pick(i: number): boolean {
    const { step } = this.state;
    if (!this.can(i) || !isGuess(step)) return false;
    this.#last = i;
    if (i === RIGHT[step]) {
      this.#found.add(step);
      return true;
    }
    this.#tried.set(step, [...(this.#tried.get(step) ?? []), i]);
    return false;
  }
  /** A point at the side is opened, and another press closes it. */
  press(id: string) {
    const { step } = this.state;
    if (!this.#open || !isGuess(step)) return;
    const point = POINTS[step].find((p) => p === id);
    if (!point) return;
    this.#point = this.#point === point ? null : point;
    this.#seen.add(point);
  }
  /** Whoever asks for a hint is shown one of the points, and not the answer. */
  hint() {
    const { step, point, seen } = this.state;
    if (!this.asks || !isGuess(step)) return;
    const all = POINTS[step];
    const next = all.find((p) => !seen.has(p)) ?? all.find((p) => p !== point);
    if (next) this.press(next);
  }
  /** What stands still meanwhile goes on. */
  shut() {
    this.#point = null;
  }
}
