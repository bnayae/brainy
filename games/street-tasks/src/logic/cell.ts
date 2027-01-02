import type { CellTask } from "./cell-item";
import { shuffled } from "./ladder";

type Chromosome = CellTask["chromosomes"][number];
/** From far to near. */
export const DEEP = ["cell", "pairs", "opened", "letters"] as const;
/** The letters as one reads them there, from left to right. */
export const FOUR = ["A", "T", "G", "C"] as const;
export interface CellState {
  depth: (typeof DEEP)[number];
  /** What was chosen among the chromosomes. */
  chosen: Chromosome | null;
  /** The letters that were read already. */
  read: readonly (typeof FOUR)[number][];
  hints: number;
}
const START: CellState = { depth: "cell", chosen: null, read: [], hints: 0 };
export const CELL_HINTS = 3;

/** One goes into a cell, to the chromosomes in it, and into one of them, until one reads the letters. Nothing is wrong there. */
export class Journey {
  readonly #task: CellTask;
  readonly #random: () => number;
  /** The ones that one chooses from this time, in any order. */
  three: readonly Chromosome[];
  state: CellState = START;
  constructor(task: CellTask, random: () => number = Math.random) {
    this.#task = task;
    this.#random = random;
    this.three = this.#draw([]);
  }
  /** One for each thing. Where several lead to the same one, it isn't the one that was there. */
  #draw(before: readonly Chromosome[]) {
    const any = shuffled(this.#task.chromosomes, this.#random);
    // What was there comes last.
    const all = [...any.filter((c) => !before.includes(c)), ...any.filter((c) => before.includes(c))];
    const one = new Map(all.toReversed().map((c) => [c.leads, c]));
    return shuffled([...one.values()], this.#random);
  }
  #set(now: Partial<CellState>) {
    this.state = { ...this.state, ...now };
  }
  open() {
    this.three = this.#draw(this.three);
    this.state = START;
  }
  /** Further in. Among the chromosomes `i` says which. At the letters one is there: null, or what this leads to. */
  deeper(i: number): Chromosome["leads"] | null {
    const { depth, chosen } = this.state;
    if (depth === "letters") return chosen?.leads ?? null;
    const which = this.three[i];
    if (depth === "pairs" && !which) return null;
    this.#set({
      depth: DEEP[DEEP.indexOf(depth) + 1],
      ...(depth === "pairs" ? { chosen: which } : {}),
      hints: 0,
    });
    return null;
  }
  /** Somebody stands at this letter. */
  reads(i: number) {
    const letter = FOUR[i];
    if (this.state.depth !== "letters" || !letter || this.state.read.at(-1) === letter) return;
    this.#set({ read: [...this.state.read.filter((l) => l !== letter), letter] });
  }
  hint() {
    this.#set({ hints: this.state.hints >= CELL_HINTS ? 1 : this.state.hints + 1 });
  }
  leave() {
    if (this.state.hints) this.#set({ hints: 0 });
  }
}
