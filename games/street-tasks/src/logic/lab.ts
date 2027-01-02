import type { LabPlace, LabTask } from "./lab-item";

type Letter = LabPlace["more"];
/** What is seen in the laboratory now. */
export interface LabState {
  /** What it is about now, or null while one chooses. */
  task: LabTask | null;
  /** The letter at each of its places. */
  letters: readonly Letter[];
  /** All the other letters of this person, which aren't shown: how much they add, from 0 to 1. */
  rest: number;
  /** The last change, or null before there was one. */
  last: { at: number; from: Letter; to: Letter } | null;
  /** How many changes there were since this was chosen. */
  changes: number;
  hints: number;
  /** How many times something was chosen here: each time somebody else sits before the glass. */
  visits: number;
}
export const LAB_HINTS = 3;
/** How much of the whole scale the letters that one can change move the shade, together. */
const MOVE = 0.6;
const other = ({ letters: [a, b] }: LabPlace, now: Letter | undefined): Letter => (now === a ? b : a);

/** The laboratory where one changes letters and sees what becomes of it. Nothing is right or wrong, and nothing is counted. */
export class Lab {
  readonly #tasks: readonly LabTask[];
  readonly #random: () => number;
  state: LabState = { task: null, letters: [], rest: 0, last: null, changes: 0, hints: 0, visits: 0 };

  constructor(tasks: readonly LabTask[], random: () => number = Math.random) {
    this.#tasks = tasks;
    this.#random = random;
  }
  #set(now: Partial<LabState>) {
    this.state = { ...this.state, ...now };
  }
  /** What this is about. The letters are others each time, so that no one of them is the one that one begins with. */
  open(id: LabTask["id"]) {
    const task = this.#tasks.find((t) => t.id === id);
    if (!task || this.state.task) return;
    this.#set({
      task,
      letters: task.places.map(({ letters }) => letters[this.#random() < 0.5 ? 0 : 1]),
      rest: this.#random(),
      last: null,
      changes: 0,
      hints: 0,
      visits: this.state.visits + 1,
    });
  }
  /** Back to where one chooses. */
  back() {
    this.#set({ task: null, letters: [], last: null, changes: 0, hints: 0 });
  }
  /** At this place the other letter comes. */
  swap(at: number) {
    const place = this.state.task?.places[at];
    const from = this.state.letters[at];
    if (!place || !from) return;
    const to = other(place, from);
    this.#set({
      letters: this.state.letters.map((l, i) => (i === at ? to : l)),
      last: { at, from, to },
      changes: this.state.changes + 1,
      hints: 0,
    });
  }
  hint() {
    this.#set({ hints: this.state.hints >= LAB_HINTS ? 1 : this.state.hints + 1 });
  }
  /** Whoever goes away finds it as it was, without the help that was open. */
  leave() {
    if (this.state.hints) this.#set({ hints: 0 });
  }
}

/**
 * How much melanin there is, from 0 to 1, as it is shown. It is a picture and not a sum: each letter moves it a little,
 * and the letters that aren't shown do the rest, so the same letters look different on somebody else.
 */
export function melanin({ task, letters, rest }: LabState): number {
  if (!task) return 0;
  const more = task.places.filter((p, i) => letters[i] === p.more).length / task.places.length;
  return task.places.length > 1 ? rest * (1 - MOVE) + more * MOVE : more;
}
