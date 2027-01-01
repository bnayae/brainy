/** What fingers do on the globe. The points are pixels of the page, and times are in seconds. */
export interface Hands {
  /** It still turns by itself. */
  readonly moves: boolean;
  grab(x: number, y: number): void;
  drag(x: number, y: number, t: number): void;
  pinch(x: number, y: number, by: number, t: number): void;
  let(t: number): void;
}
/** A finger that went further than this, in pixels, was turning the globe and chooses nothing. */
const FAR = 10;
/** And so was one that stayed longer than this, in seconds, unless hardly a picture was drawn meanwhile. */
const LONG = 0.5;
/** Two fingers are never closer than this, or a hair between them would be a great step. */
const LEAST = 24;

interface Finger {
  id: number;
  x: number;
  y: number;
}
/** One finger turns, two come nearer, and a short touch chooses. What they did before decides what a touch means. */
export class Fingers {
  readonly #hands: Hands;
  readonly #down: Finger[] = [];
  #far = 0;
  #since = 0;
  #drawn = 0;
  /** This touch chooses nothing any more: it stopped the globe, or there were two fingers. */
  #busy = false;
  #apart = 1;

  constructor(hands: Hands) {
    this.#hands = hands;
  }
  get many(): number {
    return this.#down.length;
  }
  has(id: number): boolean {
    return this.#down.some((f) => f.id === id);
  }
  /** `drawn`: how many pictures were drawn so far. */
  press(id: number, x: number, y: number, t: number, drawn: number) {
    if (this.has(id) || this.#down.length > 1) return;
    this.#down.push({ id, x, y });
    if (this.#down.length === 1) {
      this.#far = 0;
      this.#since = t;
      this.#drawn = drawn;
      // Whoever stops a globe that turns only wanted it to stop.
      this.#busy = this.#hands.moves;
    } else this.#busy = true;
    this.#hold();
  }
  move(id: number, x: number, y: number, t: number) {
    const f = this.#down.find((f) => f.id === id);
    if (!f) return;
    this.#far += Math.hypot(x - f.x, y - f.y);
    f.x = x;
    f.y = y;
    if (this.#down.length === 1) return this.#hands.drag(x, y, t);
    const [mx, my, apart] = this.#between();
    this.#hands.pinch(mx, my, apart / this.#apart, t);
    this.#apart = apart;
  }
  /** True: it was a short touch, and chooses what is there. `gone`: the page took the finger away. */
  lift(id: number, t: number, drawn: number, gone = false): boolean {
    const i = this.#down.findIndex((f) => f.id === id);
    if (i < 0) return false;
    this.#down.splice(i, 1);
    if (this.#down.length) {
      // The other one goes on turning it from where it is.
      this.#hold();
      return false;
    }
    this.#hands.let(t);
    const short = t - this.#since <= LONG || drawn - this.#drawn <= 3;
    return !gone && !this.#busy && short && this.#far <= FAR;
  }
  /** All of them are gone, such as when one walks away. */
  clear() {
    this.#down.length = 0;
  }
  #hold() {
    const [x, y, apart] = this.#between();
    this.#apart = apart;
    this.#hands.grab(x, y);
  }
  #between(): [x: number, y: number, apart: number] {
    const [a, b] = this.#down;
    if (!a) return [0, 0, 1];
    if (!b) return [a.x, a.y, 1];
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.max(LEAST, Math.hypot(a.x - b.x, a.y - b.y))];
  }
}
