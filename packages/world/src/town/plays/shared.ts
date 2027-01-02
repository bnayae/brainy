/** Something that is brought once, and given to everybody who asks for it. When the last one gave it back, it is let go of. */
export class Shared<V> {
  readonly #make: () => Promise<V>;
  readonly #drop: (it: V) => void;
  #coming: Promise<V> | null = null;
  #here: V | null = null;
  #used = 0;
  constructor(make: () => Promise<V>, drop: (it: V) => void) {
    this.#make = make;
    this.#drop = drop;
  }
  /** It is on its way, so that it is there when somebody asks. */
  bring(): Promise<V> {
    this.#coming ??= this.#make().then(
      (it) => {
        this.#here = it;
        return it;
      },
      (e: unknown) => {
        this.#coming = null;
        throw e;
      },
    );
    return this.#coming;
  }
  /** At once when it is there, and otherwise when it came. Gives what gives it back. Without it nothing happens. */
  use(then: (it: V) => void): () => void {
    let wants = true;
    let has = false;
    const gets = (it: V) => {
      if (!wants) return;
      has = true;
      this.#used++;
      then(it);
    };
    if (this.#here) gets(this.#here);
    else void this.bring().then(gets, () => {});
    return () => {
      wants = false;
      if (!has) return;
      has = false;
      if (--this.#used > 0 || !this.#here) return;
      this.#drop(this.#here);
      this.#here = this.#coming = null;
    };
  }
}
