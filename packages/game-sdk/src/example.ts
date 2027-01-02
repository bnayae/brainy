/**
 * Help teaches how to solve and never solves (docs/game-patterns.md): whoever asks looks at another one of the same kind,
 * from its question to why it is so, and turns the steps at their own pace. Their own one waits meanwhile as it is.
 */
export class Example<Step> {
  #steps: readonly Step[] = [];
  #at = 0;
  /** The step that is looked at, or null while one is at the exercise itself. */
  get now(): Step | null {
    return this.#steps[this.#at] ?? null;
  }
  get on(): boolean {
    return this.#steps.length > 0;
  }
  /** Which step it is, for the page. */
  get page(): ExamplePage | undefined {
    return this.on ? { step: this.#at, of: this.#steps.length } : undefined;
  }
  open(steps: readonly Step[]) {
    this.#steps = steps;
    this.#at = 0;
  }
  /** A step on or back. After the last one it is the player's turn. */
  turn(by: 1 | -1) {
    const to = this.#at + by;
    if (to >= this.#steps.length) this.close();
    else this.#at = Math.max(0, to);
  }
  close() {
    this.#steps = [];
    this.#at = 0;
  }
}
export interface ExamplePage {
  step: number;
  of: number;
}
/** What one can do with an example: look at one, go a step on or back in it, or go back to one's own exercise. */
export type Showing = "open" | "on" | "back" | "close";
/** Does it. `steps` are only made for whoever asks. */
export function show<Step>(example: Example<Step>, way: Showing, steps: () => readonly Step[]) {
  if (way === "open") example.open(steps());
  else if (way === "close") example.close();
  else example.turn(way === "on" ? 1 : -1);
}

/** What makes two exercises alike, and what gives one of them away. */
export interface Alike<Task> {
  /** Only one of the same kind shows the way to it. */
  kind?(task: Task): string;
  /** Others to look at, where all of its own kind come out the same and so any of them would be the answer. */
  among?(task: Task): readonly Task[] | null;
  /** All that comes out on the way. An example with the answer of the exercise would be the answer. */
  tells(task: Task): readonly (string | number)[];
  answer(task: Task): string | number;
  /** The smaller ones are easier to see through. */
  size(task: Task): number;
}
/** How many of the easiest ones take turns, so that it isn't always the same one: so many, and of very many a quarter. */
const TURNS = 3;
const SHARE = 0.25;
/** Another one of the same kind and never the same one, as easy as there is. `turn`: how many were looked at before. */
export function alike<Task extends { id: string }>(
  all: readonly Task[],
  task: Task,
  { kind, among, tells, answer, size }: Alike<Task>,
  turn = 0,
): Task | null {
  const own = answer(task);
  const mine = kind?.(task);
  // The size of each is worked out once. There may be more than a thousand, and sorting compares each many times.
  const others = (among?.(task) ?? all.filter((t) => kind?.(t) === mine))
    .filter((t) => t.id !== task.id && !tells(t).includes(own))
    .map((t) => ({ t, large: size(t) }))
    .sort((a, b) => a.large - b.large);
  // One that is harder than the exercise itself is taken only when there is no other.
  const most = size(task);
  const easier = others.filter(({ large }) => large <= most);
  const from = (easier.length ? easier : others).slice(
    0,
    easier.length ? Math.max(TURNS, Math.ceil(easier.length * SHARE)) : 1,
  );
  return from[turn % from.length]?.t ?? null;
}
