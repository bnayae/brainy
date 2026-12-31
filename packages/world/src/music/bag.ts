/** Gives one after another in a mixed order. Everything comes once before anything comes again, and never twice in a row. */
export class Bag {
  #all: readonly string[];
  #left: string[] = [];
  #last: string | null;
  #random: () => number;

  /** `last` is what was given the last time, before the game was closed. */
  constructor(all: readonly string[], last: string | null = null, random = Math.random) {
    this.#all = all;
    this.#last = last;
    this.#random = random;
  }
  next(): string | null {
    if (!this.#left.length) {
      this.#left = [...this.#all];
      for (let i = this.#left.length - 1; i > 0; i--) {
        const k = Math.floor(this.#random() * (i + 1));
        [this.#left[i], this.#left[k]] = [this.#left[k] as string, this.#left[i] as string];
      }
      // It is taken from the end. What was heard last waits for the end of this round.
      if (this.#left.length > 1 && this.#left.at(-1) === this.#last) this.#left.reverse();
    }
    this.#last = this.#left.pop() ?? null;
    return this.#last;
  }
}
