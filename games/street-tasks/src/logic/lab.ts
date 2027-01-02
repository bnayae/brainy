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
  /** One guesses first what the other letter does here, and then it comes. Null: nothing is asked now. */
  asks: { at: number; from: Letter; to: Letter } | null;
  /** Whether the last change did what one thought. Null: nobody guessed it. */
  guessed: boolean | null;
  /** The last letter did more at one place and less at another. */
  both: boolean;
  hints: number;
  /** How many times something was chosen here: each time somebody else sits before the glass. */
  visits: number;
}
export const LAB_HINTS = 3;
/** How much of the whole scale the letters that one can change move the shade, together. */
const MOVE = 0.6;
/** So many times one guesses, and then one changes freely. Where there are many places, a second guess is worth it. */
const GUESSES = (task: LabTask) => (task.places.length > 1 ? 2 : 1);
/** Nothing was done yet with what one chose. */
const NEW = { last: null, changes: 0, asks: null, guessed: null, both: false, hints: 0 } as const;
const other = ({ letters: [a, b] }: LabPlace, now: Letter | undefined): Letter => (now === a ? b : a);

/**
 * The laboratory where one changes letters and sees what becomes of it. The first times one guesses before one sees, and a
 * guess that comes out the other way round is as good a beginning. Nothing is counted.
 */
export class Lab {
  readonly #tasks: readonly LabTask[];
  readonly #random: () => number;
  /** How many times one guessed at each thing, in this visit to the street. */
  readonly #guesses = new Map<LabTask["id"], number>();
  /** What each letter did at each place, since this was chosen: whether there was more. */
  #did: { at: number; letter: Letter; more: boolean }[] = [];
  state: LabState = {
    task: null,
    letters: [],
    rest: 0,
    last: null,
    changes: 0,
    asks: null,
    guessed: null,
    both: false,
    hints: 0,
    visits: 0,
  };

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
    this.#did = [];
    this.#set({
      ...NEW,
      task,
      letters: task.places.map(({ letters }) => letters[this.#random() < 0.5 ? 0 : 1]),
      rest: this.#random(),
      visits: this.state.visits + 1,
    });
  }
  /** Back to where one chooses. */
  back() {
    this.#set({ ...NEW, task: null, letters: [] });
  }
  /** Whether one guesses before the letter at this place changes: the first times, and only where one wasn't yet. */
  wonders(at: number) {
    const { task, asks } = this.state;
    if (!task?.places[at] || asks || this.#did.some((d) => d.at === at)) return false;
    return (this.#guesses.get(task.id) ?? 0) < GUESSES(task);
  }
  /** What will the other letter do here? */
  ask(at: number) {
    const place = this.state.task?.places[at];
    const from = this.state.letters[at];
    if (place && from && this.wonders(at))
      this.#set({ asks: { at, from, to: other(place, from) }, hints: 0 });
  }
  /** One thinks that there will be more melanin, or less. The letter comes, and shows it. */
  guess(more: boolean) {
    const { task, asks } = this.state;
    if (!task || !asks) return;
    this.#guesses.set(task.id, (this.#guesses.get(task.id) ?? 0) + 1);
    this.swap(asks.at);
    this.#set({ guessed: this.#did.at(-1)?.more === more });
  }
  /** Whoever doesn't want to guess now goes back to the letters. */
  unask() {
    this.#set({ asks: null, hints: 0 });
  }
  /** At this place the other letter comes. */
  swap(at: number) {
    const place = this.state.task?.places[at];
    const from = this.state.letters[at];
    if (!place || !from) return;
    const to = other(place, from);
    const more = to === place.more;
    this.#did.push({ at, letter: to, more });
    this.#set({
      letters: this.state.letters.map((l, i) => (i === at ? to : l)),
      last: { at, from, to },
      changes: this.state.changes + 1,
      asks: null,
      guessed: null,
      both: this.#did.some((d) => d.letter === to && d.at !== at && d.more !== more),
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
