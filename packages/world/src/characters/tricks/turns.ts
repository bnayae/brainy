/**
 * Whose turn it is among the powers of a character. Its own is the first, and then all the others in a mixed order.
 * Each comes back only after all of them were used, and never twice in a row.
 */
export class Turns<X> {
  readonly #all: X[];
  readonly #random: () => number;
  #left: X[];
  #last?: X;

  constructor(own: X, random = Math.random) {
    this.#all = [own];
    this.#left = [own];
    this.#random = random;
  }
  /** More powers have come, and wait for their turn. */
  learn(more: readonly X[]) {
    const first = this.#last === undefined;
    this.#all.push(...more);
    this.#left = first ? [this.next, ...this.#mixed(more)] : this.#mixed(more);
    if (!this.#left.length) this.#left = [...this.#all];
  }
  /** What the next use will be. */
  get next(): X {
    return this.#left[0] as X;
  }
  take(): X {
    const now = this.#left.shift() as X;
    this.#last = now;
    if (!this.#left.length) {
      this.#left = this.#mixed(this.#all);
      // The last one of a round doesn't begin the round after it.
      if (this.#left.length > 1 && this.next === now) this.#left.push(this.#left.shift() as X);
    }
    return now;
  }
  #mixed(list: readonly X[]) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.#random() * (i + 1));
      [out[i], out[j]] = [out[j] as X, out[i] as X];
    }
    return out;
  }
}
