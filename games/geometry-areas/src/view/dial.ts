/** How long until a direction that is held is taken again: a while at first, and then faster. */
const AGAIN = [420, 240, 170, 130];

/** What can be turned. */
interface Dial {
  turn(by: number): void;
}
/** Makes steps of the dial out of a stick: up and down is ten, right and left is one. The longer it is held, the faster. */
export class Turner {
  #dial: Dial;
  #by = 0;
  #count = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(dial: Dial) {
    this.#dial = dial;
  }
  /** Where the stick is now. In the middle nothing turns. */
  move(x: number, y: number) {
    const [ax, ay] = [Math.abs(x), Math.abs(y)];
    const by = Math.max(ax, ay) < 0.45 ? 0 : ay > ax ? Math.sign(y) * 10 : Math.sign(x);
    if (by === this.#by) return;
    this.stop();
    this.#by = by;
    this.#step();
  }
  #step = () => {
    if (!this.#by) return;
    this.#dial.turn(this.#by);
    this.#timer = setTimeout(this.#step, AGAIN[Math.min(this.#count++, AGAIN.length - 1)]);
  };
  stop() {
    clearTimeout(this.#timer);
    this.#by = 0;
    this.#count = 0;
  }
}
