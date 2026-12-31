/** What sets an amount. It answers how much really changed, because an amount ends at nothing and at the most there is. */
export type Turn = (by: number) => number;

/** Degrees that a finger goes around for one more: a quarter of the way around is always ten. */
export const EACH = 9;
/** From here on a finger is on the ring and not in the middle, as a part of the way from the middle to the edge. */
const RING = 0.45;
/** Degrees that a finger goes before it turns the ring, and doesn't only press on it. */
const SLIP = 12;
/** How long a press is held until it counts again and again, and then how long between two: a while, and then faster. */
const HELD = 300;
const AGAIN = [420, 240, 170, 130];

/** One step for a direction: up and down is ten, right and left is one. */
export function stepTo(x: number, y: number): number {
  if (Math.max(Math.abs(x), Math.abs(y)) < RING) return 0;
  return Math.abs(y) > Math.abs(x) ? Math.sign(y) * 10 : Math.sign(x);
}
/** The same step again and again for as long as it is held, faster and faster. An arrow of the keyboard does it too. */
export class Repeat {
  #turn: Turn;
  #by = 0;
  #count = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;

  constructor(turn: Turn) {
    this.#turn = turn;
  }
  /** Where it is held now. In the middle nothing turns. */
  move(x: number, y: number) {
    const by = stepTo(x, y);
    if (by === this.#by) return;
    this.stop();
    this.#by = by;
    this.#step();
  }
  #step = () => {
    if (!this.#by) return;
    this.#turn(this.#by);
    this.#timer = setTimeout(this.#step, AGAIN[Math.min(this.#count++, AGAIN.length - 1)]);
  };
  stop() {
    clearTimeout(this.#timer);
    this.#by = 0;
    this.#count = 0;
  }
}

/** Degrees from the top, as the hands of a clock go. */
const around = (x: number, y: number) => (Math.atan2(x, y) * 180) / Math.PI;
const between = (from: number, to: number) => ((((to - from + 180) % 360) + 360) % 360) - 180;

/**
 * A finger on the control. Pressed at one of the four numbers and let go, it changes by that number, and held it goes on.
 * Moved around the ring it turns it, always at the same pace, and then it presses nothing.
 */
export class Finger {
  #turn: Turn;
  #repeat: Repeat;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** middle: not on the ring yet. press: on it, and nothing counted yet. held: it counts again and again. turn: around. */
  #does: "nothing" | "middle" | "press" | "held" | "turn" = "nothing";
  #at: [x: number, y: number] = [0, 0];
  /** Where it was on the ring, in degrees, and how far it went from there and wasn't counted. */
  #angle = 0;
  #far = 0;
  /** Which press it is, from the first one on. */
  #press = 0;

  constructor(turn: Turn) {
    this.#turn = turn;
    this.#repeat = new Repeat(turn);
  }
  get turning() {
    return this.#does === "turn";
  }
  /** x goes right and y goes up, and 1 is from the middle to the edge. */
  down(x: number, y: number) {
    this.stop();
    this.#does = "middle";
    this.move(x, y);
  }
  move(x: number, y: number) {
    if (this.#does === "nothing") return;
    this.#at = [x, y];
    const out = Math.hypot(x, y) >= RING;
    if (this.#does === "middle") {
      if (!out) return;
      this.#does = "press";
      this.#angle = around(x, y);
      this.#far = 0;
      const press = ++this.#press;
      this.#timer = setTimeout(() => {
        // On a slow phone the finger may be gone already, and that is told only with the next picture.
        requestAnimationFrame(() => {
          if (this.#does !== "press" || this.#press !== press) return;
          this.#does = "held";
          this.#repeat.move(...this.#at);
        });
      }, HELD);
      return;
    }
    if (!out) {
      // Back in the middle: what was only begun doesn't count. A turn waits there, and goes on from where it comes out.
      if (this.#does === "turn") this.#lost = true;
      else {
        this.stop();
        this.#does = "middle";
      }
      return;
    }
    const angle = around(x, y);
    if (this.#lost) {
      this.#lost = false;
      this.#angle = angle;
      return;
    }
    this.#far += between(this.#angle, angle);
    this.#angle = angle;
    // At its end the ring stands still, and goes back as soon as the finger does.
    if (this.#end && Math.sign(this.#far) === this.#end) this.#far = 0;
    else this.#end = 0;
    if (this.#does !== "turn") {
      if (Math.abs(this.#far) < SLIP) return;
      this.stop();
      this.#does = "turn";
    }
    // A hair less than a whole one counts too, or rounding could end a quarter at nine.
    const by = Math.trunc((this.#far * 1.001) / EACH);
    if (!by) return;
    const real = this.#turn(by);
    this.#far = real === by ? this.#far - by * EACH : 0;
    if (real !== by) this.#end = Math.sign(by);
  }
  /** It came out of the ring to the middle while it turned. */
  #lost = false;
  /** There is no more on this side: 1 or -1. */
  #end = 0;
  up() {
    const pressed = this.#does === "press";
    const by = stepTo(...this.#at);
    this.stop();
    if (pressed && by) this.#turn(by);
  }
  stop() {
    clearTimeout(this.#timer);
    this.#repeat.stop();
    this.#does = "nothing";
    this.#lost = false;
    this.#end = 0;
  }
}
