/**
 * What one may find out at the sides before one decides: which of them is open, and which were. None of them says what comes
 * out, and together they are the way to it (docs/game-patterns.md). Another task begins anew.
 */
export class Clues<Task, Clue extends string> {
  readonly #of: (task: Task) => readonly Clue[];
  #open: Clue | null = null;
  #seen = new Set<Clue>();
  #now = "";

  /** `of`: what may be found out about a task. */
  constructor(of: (task: Task) => readonly Clue[]) {
    this.#of = of;
  }
  get open() {
    return this.#open;
  }
  /** Another exercise stands there, or the same one once more. */
  begin(now: string) {
    if (now === this.#now) return;
    this.#now = now;
    this.#open = null;
    this.#seen.clear();
  }
  close() {
    this.#open = null;
  }
  /** Opens one, and closes it when it was open. What doesn't belong to this task does nothing. */
  press(task: Task, id: string) {
    const clue = this.#of(task).find((c) => c === id);
    if (!clue) return;
    this.#open = clue === this.#open ? null : clue;
    this.#seen.add(clue);
  }
  /** `missed`: something was tried and wasn't it. Only then one of them calls: the first that wasn't looked at. */
  all(task: Task, missed: boolean): { id: Clue; open: boolean; seen: boolean; next: boolean }[] {
    const all = this.#of(task);
    const next = missed && !this.#open ? all.find((c) => !this.#seen.has(c)) : undefined;
    return all.map((id) => ({
      id,
      open: id === this.#open,
      seen: this.#seen.has(id),
      next: id === next,
    }));
  }
}
