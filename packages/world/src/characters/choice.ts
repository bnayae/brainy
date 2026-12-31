/** Which power comes next. `here` is what has already come to this place. */
export interface Which<X> {
  /** The ones that are needed first, besides its own. */
  coming(most?: number): X[];
  next(here: ReadonlySet<X>): X;
  take(here: ReadonlySet<X>): X;
}

/** The power that a child chose for a character. It stays until another one is chosen, also after the app was closed. */
export class Choice<X extends string> implements Which<X> {
  /** Its own first, and then the others. */
  readonly all: readonly X[];
  readonly #key: string;
  #now: X;

  constructor(id: string, own: X, more: readonly X[] = []) {
    this.all = [own, ...more];
    this.#key = `brainy.power.${id}`;
    const saved = read(this.#key);
    this.#now = this.all.find((x) => x === saved) ?? own;
  }
  choose(x: X) {
    if (!this.all.includes(x)) return;
    this.#now = x;
    try {
      localStorage.setItem(this.#key, x);
    } catch {
      // Without a place to keep it, it stays until the app is closed.
    }
  }
  /** Where only a few can come, the chosen one does, and nothing when that is its own. */
  coming(most = Number.POSITIVE_INFINITY): X[] {
    const [own, ...more] = this.all;
    if (most >= more.length) return more;
    return this.#now === own ? [] : [this.#now, ...more.filter((x) => x !== this.#now)].slice(0, most);
  }
  /** Until the chosen one has come, its own stands in for it. */
  next(here: ReadonlySet<X>): X {
    return here.has(this.#now) ? this.#now : (this.all[0] as X);
  }
  take(here: ReadonlySet<X>): X {
    return this.next(here);
  }
}
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
