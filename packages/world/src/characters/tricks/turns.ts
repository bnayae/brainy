/**
 * Whose turn it is among the powers of a character. Its own is the first, and then all the others in a mixed order.
 * Each comes back only after all of them were used, and never twice in a row. A round goes on from place to place.
 * `here` is what has come in this place: what hasn't yet keeps its turn, and its own stands in for it.
 */
export class Turns<X> {
  readonly #own: X;
  readonly #all: readonly X[];
  readonly #random: () => number;
  #left: X[];
  #last?: X;

  constructor(own: X, more: readonly X[] = [], random = Math.random) {
    this.#own = own;
    this.#all = [own, ...more];
    this.#random = random;
    this.#left = [own, ...this.#mixed(more)];
  }
  /** The ones that are needed first, besides its own. */
  coming(most = Number.POSITIVE_INFINITY): X[] {
    const others = (list: readonly X[]) => list.filter((x) => x !== this.#own);
    const left = others(this.#left);
    return [...left, ...others(this.#all).filter((x) => !left.includes(x))].slice(0, most);
  }
  /** What the next use will be. */
  next(here: ReadonlySet<X>): X {
    const can = this.#left.filter((x) => x === this.#own || here.has(x));
    return can.find((x) => x !== this.#last) ?? can[0] ?? this.#own;
  }
  take(here: ReadonlySet<X>): X {
    const now = this.next(here);
    this.#left = this.#left.filter((x) => x !== now);
    this.#last = now;
    if (!this.#left.length) this.#left = this.#mixed(this.#all);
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
