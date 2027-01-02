/** What goes on for a while, one picture after the other. */
interface Move {
  long: number;
  gone: number;
  each(k: number): void;
  done(): void;
}
export class Moves {
  #all: Move[] = [];
  /** `each` is told how far it is, from 0 to 1, and it takes so many seconds. */
  add(long: number, each: (k: number) => void): Promise<void> {
    return new Promise((done) => {
      this.#all.push({ long, gone: 0, each, done });
    });
  }
  /** `calm`: one sees how it ends, and has time to look. */
  step(dt: number, calm: boolean) {
    for (const m of [...this.#all]) {
      m.gone += dt;
      m.each(calm ? 1 : Math.min(1, m.gone / m.long));
      if (m.gone < (calm ? Math.min(0.9, m.long) : m.long)) continue;
      this.#all.splice(this.#all.indexOf(m), 1);
      m.done();
    }
  }
  /** Nothing goes on now. */
  get idle() {
    return !this.#all.length;
  }
  /** Nobody waits for the end of any of them. */
  halt() {
    this.#all = [];
  }
}
